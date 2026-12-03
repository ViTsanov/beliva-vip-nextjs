"use client";

import React, { useState, useEffect } from 'react';
import { storage, db } from '@/lib/firebase';
import { auth } from '@/lib/firebaseAuth';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { collection, addDoc, onSnapshot, query, orderBy, deleteDoc, doc, serverTimestamp, getDocs } from 'firebase/firestore';
import { Upload, Trash2, Search, X, Check, Loader2, Link as LinkIcon, Image as ImageIcon } from 'lucide-react';
import { convertToWebP } from '@/lib/utils/imageConverter';
import imageLoader from '@/lib/imageLoader';
import { isVariantUrl } from '@/lib/images/variantUrl';

// Готовите размери на снимките (src/lib/images/server.ts) — една заявка за една снимка.
async function callImageVariants<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/admin/image-variants', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Грешка ${res.status}`);
  return data as T;
}

// Прави размерите на снимка по адрес. При неуспех (напр. линк, който не се сваля) връща null — тогава пазим
// оригиналния адрес и сайтът показва снимката както преди, просто без смаляване.
async function tryIngest(url: string): Promise<{ url: string; width: number; height: number } | null> {
  try {
    return await callImageVariants<{ url: string; width: number; height: number }>({ action: 'ingest', url });
  } catch (e) {
    console.warn('[MediaLibrary] Без размери за', url, e);
    return null;
  }
}

// Дефинираме глобалните обекти за Google Picker
declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

interface MediaLibraryProps {
  onSelect?: (url: string) => void;
  onClose?: () => void;
}

export default function MediaLibrary({ onSelect, onClose }: MediaLibraryProps) {
  const [images, setImages] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  
  // Добавихме 'drive' като опция за табовете
  const [uploadMode, setUploadMode] = useState<'file' | 'url' | 'drive'>('file');
  
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [customName, setCustomName] = useState('');

  // Състояния за Google Drive Picker
  const [pickerReady, setPickerReady] = useState(false);

  // „Генерирай размери“ — прави готовите размери за всички стари снимки, които сайтът ползва (турове, статии,
  // настройки, библиотеката), и заменя адресите им в базата. Стъпки: 1) сървърът намира всички адреси без размери;
  // 2) за всеки поотделно прави размерите (1–3 s); 3) накрая заменя старите адреси с новите навсякъде наведнъж.
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrateStatus, setMigrateStatus] = useState('');
  const [migrateResult, setMigrateResult] = useState<{ done: number; failed: string[]; updatedDocs: number } | null>(null);

  // Кои снимки от библиотеката се обработват в момента — spinner само върху тях
  const [optimizingIds, setOptimizingIds] = useState<Set<string>>(new Set());

  const handleVariantsForImage = async (img: any) => {
    setOptimizingIds(prev => new Set(prev).add(img.id));
    try {
      const result = await callImageVariants<{ url: string }>({ action: 'ingest', url: img.url });
      const { updatedDocs } = await callImageVariants<{ updatedDocs: number }>({ action: 'rewrite', mapping: { [img.url]: result.url } });
      alert(`"${img.name}" е готова във всички размери. Обновени документи: ${updatedDocs}.`);
    } catch (e) {
      alert(`Грешка при "${img.name}": ${e instanceof Error ? e.message : 'неизвестна'}`);
    } finally {
      setOptimizingIds(prev => {
        const next = new Set(prev);
        next.delete(img.id);
        return next;
      });
    }
  };

  // По подразбиране — само снимките, които сайтът реално показва. Останалите в библиотеката получават размерите си
  // в момента, в който някой ги избере за тур/статия (handleSelect) — не е нужно да чакаш за всичките ~500.
  const [includeLibraryOnly, setIncludeLibraryOnly] = useState(false);

  const handleMigrateAll = async () => {
    if (!confirm('Ще направя готови размери на снимките и ще обновя адресите им в туровете, статиите и настройките. Напредъкът се записва на всеки 25 снимки — ако затвориш страницата, следващото пускане продължава оттам. Продължаваме ли?')) return;
    setIsMigrating(true);
    setMigrateResult(null);
    const failed: string[] = [];
    let pending: Record<string, string> = {};
    let done = 0;
    let updatedDocs = 0;

    // Записва натрупаните замени в базата — сайтът започва да ползва новите адреси веднага, не чак накрая
    // Записите вървят едно след друго (верига), никога две наведнъж — иначе две замени в едно и също поле на тур
    // можеха да се презапишат взаимно.
    let chain: Promise<void> = Promise.resolve();
    const flush = () => {
      if (!Object.keys(pending).length) return chain;
      const chunk = pending;
      pending = {};
      chain = chain.then(async () => {
        updatedDocs += (await callImageVariants<{ updatedDocs: number }>({ action: 'rewrite', mapping: chunk })).updatedDocs;
      });
      return chain;
    };

    try {
      setMigrateStatus('Търся снимките в базата…');
      const { urls } = await callImageVariants<{ urls: { url: string; docs: number; used: boolean }[] }>({ action: 'scan' });
      const queue = includeLibraryOnly ? urls : urls.filter(u => u.used);
      const total = queue.length;
      const started = Date.now();
      let next = 0;
      let processed = 0;

      // 4 снимки наведнъж — сървърът обработва всяка в отделна заявка, а повечето време е чакане на мрежата
      const worker = async () => {
        while (next < queue.length) {
          const item = queue[next++];
          const result = await tryIngest(item.url);
          if (result) {
            pending[item.url] = result.url;
            done++;
          } else {
            failed.push(item.url);
          }
          processed++;
          const perImage = (Date.now() - started) / processed;
          const left = Math.ceil(((total - processed) * perImage) / 60000);
          setMigrateStatus(`Снимка ${processed} от ${total}${processed < total ? ` · остават ~${left} мин.` : ''}`);
          if (Object.keys(pending).length >= 25) await flush();
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, total) }, worker));

      setMigrateStatus('Обновявам адресите в базата…');
      await flush();
      setMigrateResult({ done, failed, updatedDocs });
    } catch (e) {
      alert(`Грешка: ${e instanceof Error ? e.message : 'неизвестна'}. Готовото до момента е записано — пусни бутона пак, за да продължиш.`);
      await flush().catch(() => undefined);
    } finally {
      setMigrateStatus('');
      setIsMigrating(false);
    }
  };

  // Избор на снимка за тур/статия: ако още няма размери, ги правим сега (1–3 s), за да не влезе бавна снимка в сайта
  const handleSelect = async (img: any) => {
    if (!onSelect) return;
    if (isVariantUrl(img.url)) return onSelect(img.url);
    setOptimizingIds(prev => new Set(prev).add(img.id));
    try {
      const result = await tryIngest(img.url);
      if (result) {
        await callImageVariants({ action: 'rewrite', mapping: { [img.url]: result.url } }).catch(() => undefined);
        onSelect(result.url);
      } else {
        onSelect(img.url);
      }
    } finally {
      setOptimizingIds(prev => {
        const next = new Set(prev);
        next.delete(img.id);
        return next;
      });
    }
  };

  // 1. Зареждане на Firebase снимки — чакаме Firebase Auth сесията реално да се възстанови (onAuthStateChanged), преди да
  // стреляме onSnapshot към "media" колекцията — без това, ако заявката тръгне преди auth.currentUser да се
  // попълни, request.auth е null за Firestore правилата — резултат: "Missing or insufficient permissions".
  useEffect(() => {
    let unsubSnapshot: (() => void) | undefined;
    const unsubAuth = auth.onAuthStateChanged((user) => {
      if (user) {
        const q = query(collection(db, "media"), orderBy("createdAt", "desc"));
        unsubSnapshot = onSnapshot(q, (snap) => {
          setImages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
      }
    });
    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, []);

  // 2. Зареждане на скриптовете за Google Drive Picker
  useEffect(() => {
    const loadScript = (src: string) => {
      return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve(true);
        document.body.appendChild(script);
      });
    };

    Promise.all([
      loadScript('https://apis.google.com/js/api.js'),
      loadScript('https://accounts.google.com/gsi/client')
    ]).then(() => {
      if (window.gapi) {
        window.gapi.load('picker', () => setPickerReady(true));
      }
    });
  }, []);

  // --------------------------------------------------------
  // ЛОГИКА ЗА СТАНДАРТНО КАЧВАНЕ (ФАЙЛ И ЛИНК)
  // --------------------------------------------------------
  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName) return alert("Моля, напишете име за снимката!");
    if (uploadMode === 'file' && !file) return alert("Моля, изберете файл!");
    if (uploadMode === 'url' && !externalUrl) return alert("Моля, поставете линк!");

    setUploading(true);

    try {
      let finalUrl = '';
      let storagePath = 'external';

      if (uploadMode === 'file' && file) {
          // Оригиналът (смален до 2000px) остава в Firebase Storage като архив; сайтът ползва готовите размери
          const { blob, fileName } = await convertToWebP(file);
          const storageRef = ref(storage, `library/${Date.now()}-${fileName}`);
          await uploadBytes(storageRef, blob);
          finalUrl = await getDownloadURL(storageRef);
          storagePath = storageRef.fullPath;
      } 
      else if (uploadMode === 'url') {
          finalUrl = externalUrl;
      }

      // Готовите размери — веднага, за да е бърза снимката още за първия посетител
      const variants = await tryIngest(finalUrl);
      if (!variants && uploadMode === 'file') {
        alert('Снимката е качена, но размерите не станаха. Натисни жълтия бутон върху нея, за да опиташ пак.');
      }

      await addDoc(collection(db, "media"), {
        name: customName,
        url: variants?.url || finalUrl,
        path: storagePath,
        ...(variants ? { sourceUrl: finalUrl, width: variants.width, height: variants.height } : {}),
        createdAt: serverTimestamp()
      });

      setFile(null);
      setExternalUrl('');
      setCustomName('');
      
    } catch (err) {
      console.error(err);
      alert("Грешка при добавяне");
    } finally {
      setUploading(false);
    }
  };

  // --------------------------------------------------------
  // ЛОГИКА ЗА GOOGLE DRIVE PICKER
  // --------------------------------------------------------
  const handleOpenDrivePicker = () => {
    if (!pickerReady) return alert("Google API все още се зарежда...");

    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      callback: (response: any) => {
        if (response.access_token) {
          createPicker(response.access_token);
        }
      }
    });
    client.requestAccessToken();
  };

  const createPicker = (token: string) => {
    const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS);
    view.setMimeTypes('image/png,image/jpeg,image/jpg,image/webp');
    view.setIncludeFolders(true);

    const picker = new window.google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(process.env.NEXT_PUBLIC_GOOGLE_API_KEY)
      .setCallback(pickerCallback)
      .build();
    picker.setVisible(true);
  };

  const pickerCallback = async (data: any) => {
    if (data.action === window.google.picker.Action.PICKED) {
      setUploading(true);
      try {
        const file = data.docs[0];
        const fileId = file.id;
        const fileName = file.name;
        
        // Магическият линк с коригиран синтаксис (добавен '$')
        const driveUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;

        // Ако файлът е споделен публично, сървърът може да го свали и да направи размерите; иначе остава линкът
        const variants = await tryIngest(driveUrl);

        await addDoc(collection(db, "media"), {
          name: fileName, // Взимаме името директно от файла в Drive
          url: variants?.url || driveUrl,
          ...(variants ? { sourceUrl: driveUrl, width: variants.width, height: variants.height } : {}),
          path: 'google_drive', // Специален път, за да не го търси Firebase Storage при триене
          driveId: fileId,
          createdAt: serverTimestamp()
        });

        // Връщаме се на първия таб след успешно добавяне (по желание)
        setUploadMode('file');
        
      } catch (error) {
        console.error("Грешка при запазване:", error);
        alert("Грешка при запазване на връзката към файла.");
      } finally {
        setUploading(false);
      }
    }
  };

  // --------------------------------------------------------
  // ЛОГИКА ЗА ИЗТРИВАНЕ
  // --------------------------------------------------------
  const handleDelete = async (id: string, path: string, url: string) => {
    try {
      // ПРЕДИ да трием проверяваме дали някоя екскурзия вече използва тази снимка (hero или галерия) —
      // иначе турът остава със счупена (404) снимка в сайта.
      const toursSnap = await getDocs(collection(db, "tours"));
      const usedByTours: string[] = [];
      toursSnap.forEach(d => {
        const t: any = d.data();
        const inGallery = Array.isArray(t.galleryWithCaptions) && t.galleryWithCaptions.some((g: any) => g?.url === url);
        const inImagesStr = typeof t.images === 'string' && t.images.includes(url);
        if (t.img === url || inGallery || inImagesStr) {
          usedByTours.push(t.title || d.id);
        }
      });

      if (usedByTours.length > 0) {
        const proceed = confirm(
          `⚠️ Тази снимка се използва в ${usedByTours.length} екскурзи${usedByTours.length === 1 ? 'я' : 'и'}:\n\n${usedByTours.join('\n')}\n\nАко я изтриеш, снимката ще изчезне от тези екскурзии!\n\nНаистина ли искаш да продължиш?`
        );
        if (!proceed) return;
      } else {
        if (!confirm("Сигурни ли сте?")) return;
      }

      // Трием от Storage само ако реално е качен там
      if (path && path !== 'external' && path !== 'google_drive') {
          const imgRef = ref(storage, path);
          await deleteObject(imgRef).catch(() => console.log("File missing in storage"));
      }
      // Готовите размери (в публичния bucket) — само ако никоя екскурзия не ползва снимката
      if (isVariantUrl(url) && usedByTours.length === 0) {
          await callImageVariants({ action: 'delete', url }).catch(() => console.log("Variants not deleted"));
      }
      await deleteDoc(doc(db, "media", id));
    } catch (err) {
      alert("Грешка при триене");
    }
  };

  const filteredImages = images.filter(img => 
    img.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-white rounded-[2rem] h-full flex flex-col border border-brand-gold/10 overflow-hidden shadow-xl">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
        <h3 className="font-serif font-bold text-xl text-brand-dark">
            {onSelect ? 'Избери Снимка' : 'Медийна Библиотека'}
        </h3>
        {onClose && <button onClick={onClose}><X className="text-gray-400 hover:text-red-500"/></button>}
      </div>

      <div className="flex-grow flex flex-col md:flex-row overflow-hidden">
        
        {/* ЛЯВА ЧАСТ: СПИСЪК СЪС СНИМКИ */}
        <div className="flex-grow p-6 overflow-y-auto bg-white">
            {/* Готови размери за старите снимки (виж handleMigrateAll) */}
            <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs font-bold text-amber-800">Снимките без готови размери се зареждат бавно в сайта.</p>
                  <p className="text-[10px] text-amber-600 mt-0.5">Прави всички размери (от телефон до голям екран) за снимките в туровете, статиите и настройките и обновява адресите им. Може да се спре и пусне пак — продължава оттам.</p>
                </div>
                <button
                  onClick={handleMigrateAll}
                  disabled={isMigrating}
                  className="bg-amber-500 text-white px-5 py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-amber-600 transition-all disabled:opacity-50 flex items-center gap-2 shrink-0"
                >
                  {isMigrating ? <Loader2 size={14} className="animate-spin" /> : null}
                  {isMigrating ? 'Работи...' : 'Генерирай размери'}
                </button>
              </div>
              <label className="mt-3 flex items-center gap-2 text-[11px] text-amber-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeLibraryOnly}
                  onChange={e => setIncludeLibraryOnly(e.target.checked)}
                  disabled={isMigrating}
                  className="accent-amber-500"
                />
                Включи и снимките, които са само в библиотеката (не се показват в сайта) — отнема повече време
              </label>
              {migrateStatus && (
                <p className="text-[11px] text-amber-700 mt-3 font-medium">{migrateStatus}</p>
              )}
              {migrateResult && (
                <div className="text-[11px] mt-3">
                  <p className="text-emerald-700 font-bold">
                    Готово! Снимки с размери: {migrateResult.done} · Обновени документи: {migrateResult.updatedDocs} · Без размери: {migrateResult.failed.length}
                  </p>
                  {migrateResult.failed.length > 0 && (
                    <details className="mt-1 text-amber-700">
                      <summary className="cursor-pointer">Кои не станаха (обикновено линкове от Drive, които не са публични)</summary>
                      <ul className="mt-1 space-y-0.5 break-all">
                        {migrateResult.failed.map(u => <li key={u}>{u}</li>)}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </div>

            <div className="relative mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18}/>
                <input 
                    type="text" 
                    placeholder="Търси по име..." 
                    className="w-full pl-12 pr-4 py-3 bg-gray-50 rounded-xl border-none outline-none focus:ring-2 focus:ring-brand-gold/20"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredImages.map(img => (
                    <div key={img.id} className="group relative aspect-square bg-gray-100 rounded-xl overflow-hidden border hover:border-brand-gold transition-all">
                        {/* Използваме стандартен <img> таг, който заобикаля Next.js рестрикциите! */}
                        <img 
                            src={imageLoader({ src: img.url, width: 384 })} 
                            alt={img.name} 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer" 
                        />
                        
                        {!isVariantUrl(img.url) && (
                            <div className="absolute bottom-2 left-2 bg-amber-500/90 text-white p-1 rounded-full text-[8px] px-2 backdrop-blur-sm" title="Тази снимка няма готови размери и се зарежда бавно">БЕЗ РАЗМЕРИ</div>
                        )}
                        {img.path === 'external' && (
                            <div className="absolute top-2 left-2 bg-black/50 text-white p-1 rounded-full text-[8px] px-2 backdrop-blur-sm">LINK</div>
                        )}
                        {img.path === 'google_drive' && (
                            <div className="absolute top-2 left-2 bg-blue-600/80 text-white p-1 rounded-full text-[8px] px-2 backdrop-blur-sm">DRIVE</div>
                        )}

                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-center items-center text-white p-2 text-center">
                            <span className="text-xs font-bold mb-2 line-clamp-2">{img.name}</span>
                            <div className="flex gap-2">
                                {onSelect && (
                                    <button onClick={() => handleSelect(img)} disabled={optimizingIds.has(img.id)} className="bg-brand-gold p-2 rounded-full hover:scale-110 text-brand-dark disabled:opacity-50" title="Избери">
                                        {optimizingIds.has(img.id) ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                    </button>
                                )}
                                {!isVariantUrl(img.url) && (
                                    <button
                                        onClick={() => handleVariantsForImage(img)}
                                        disabled={optimizingIds.has(img.id)}
                                        className="bg-amber-500 p-2 rounded-full hover:scale-110 disabled:opacity-50 disabled:hover:scale-100"
                                        title="Направи готовите размери на тази снимка"
                                    >
                                        {optimizingIds.has(img.id) ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                                    </button>
                                )}
                                <button onClick={() => handleDelete(img.id, img.path, img.url)} className="bg-red-500 p-2 rounded-full hover:scale-110" title="Изтрий">
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            {filteredImages.length === 0 && <div className="text-center py-20 text-gray-400">Няма намерени снимки.</div>}
        </div>

        {/* ДЯСНА ЧАСТ: ДОБАВЯНЕ НА НОВИ */}
        <div className="w-full md:w-80 bg-gray-50 p-6 border-l border-gray-100 shrink-0 overflow-y-auto">
            <h4 className="font-bold text-sm uppercase text-gray-500 mb-4">Добави нова</h4>
            
            {/* ТАБОВЕ ЗА ИЗБОР НА МЕТОД */}
            <div className="flex bg-gray-200 p-1 rounded-xl mb-6">
                <button onClick={() => setUploadMode('file')} className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition-all ${uploadMode === 'file' ? 'bg-white shadow text-brand-dark' : 'text-gray-500'}`}>Файл</button>
                <button onClick={() => setUploadMode('url')} className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition-all ${uploadMode === 'url' ? 'bg-white shadow text-brand-dark' : 'text-gray-500'}`}>Линк</button>
                <button onClick={() => setUploadMode('drive')} className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition-all ${uploadMode === 'drive' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}>Drive</button>
            </div>

            {/* ПОКАЗВАМЕ РАЗЛИЧНИ ФОРМИ СПОРЕД ИЗБРАНИЯ ТАБ */}
            {uploadMode === 'drive' ? (
                <div className="text-center py-8 space-y-4">
                  <div className="bg-blue-50 text-blue-600 p-4 rounded-xl text-xs text-left mb-4">
                    Изберете снимки директно от вашия Google Drive. Снимките не заемат място в сървъра.
                  </div>
                  <button 
                    onClick={handleOpenDrivePicker}
                    disabled={!pickerReady || uploading}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-xl font-bold transition-all disabled:opacity-50 text-sm"
                  >
                    {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />}
                    {uploading ? 'Обработка...' : 'Отвори Drive'}
                  </button>
                </div>
            ) : (
                <form onSubmit={handleAddImage} className="space-y-4">
                    {uploadMode === 'file' ? (
                        <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center bg-white hover:border-brand-gold transition-colors relative h-32 flex flex-col items-center justify-center">
                            <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                            {file ? <div className="text-brand-dark font-bold text-xs truncate max-w-full px-2">{file.name}</div> : <div className="text-gray-400 text-xs"><Upload className="mx-auto mb-2"/>Натисни за избор</div>}
                        </div>
                    ) : (
                        <div>
                            <label className="text-[10px] font-bold uppercase text-gray-400">URL</label>
                            <div className="relative">
                                <input type="text" placeholder="https://..." value={externalUrl} onChange={e => setExternalUrl(e.target.value)} className="w-full p-3 pl-10 rounded-xl border border-gray-200 mt-1 text-sm outline-none focus:border-brand-gold"/>
                                <LinkIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 mt-0.5"/>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="text-[10px] font-bold uppercase text-gray-400">Име</label>
                        <input type="text" placeholder="Напр. 'Плаж Бали'" value={customName} onChange={e => setCustomName(e.target.value)} className="w-full p-3 rounded-xl border border-gray-200 mt-1 text-sm outline-none focus:border-brand-gold" />
                    </div>

                    <button type="submit" disabled={uploading || (!file && !externalUrl) || !customName} className="w-full bg-brand-dark text-white py-3 rounded-xl font-bold uppercase text-xs hover:bg-brand-gold hover:text-brand-dark transition-all disabled:opacity-50 flex justify-center items-center gap-2">
                        {uploading ? <Loader2 className="animate-spin" size={16}/> : (uploadMode === 'file' ? <Upload size={16}/> : <Check size={16}/>)}
                        {uploading ? 'Обработка...' : 'Запиши'}
                    </button>
                </form>
            )}
        </div>

      </div>
    </div>
  );
}