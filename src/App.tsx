import { AnimatePresence, motion, PanInfo } from "framer-motion";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";

type Slide = {
  id: number;
  name: string;
  src: string;
  link: string;
};

type PersistedGalleryState = {
  slides: Slide[];
  slideshowInterval: number;
};

const STORAGE_KEY = "gallery-flow-state-v1";

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.readAsDataURL(file);
  });

export default function App() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newLink, setNewLink] = useState("");
  const [slideshowInterval, setSlideshowInterval] = useState(10);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentSlide = useMemo(() => slides[currentIndex], [slides, currentIndex]);

  useEffect(() => {
    if (!isFullscreen || slides.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, slideshowInterval * 1000);

    return () => window.clearInterval(timer);
  }, [isFullscreen, slides.length, slideshowInterval]);

  useEffect(() => {
    if (!isFullscreen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
        return;
      }

      if (event.key === "ArrowRight") {
        setCurrentIndex((prev) => (prev + 1) % slides.length);
      }

      if (event.key === "ArrowLeft") {
        setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, slides.length]);

  useEffect(() => {
    try {
      const rawState = window.localStorage.getItem(STORAGE_KEY);
      if (!rawState) {
        return;
      }

      const parsedState = JSON.parse(rawState) as Partial<PersistedGalleryState>;
      if (Array.isArray(parsedState.slides)) {
        setSlides(parsedState.slides.filter((slide) => Boolean(slide?.src && slide?.name && slide?.id)));
      }

      if (typeof parsedState.slideshowInterval === "number") {
        setSlideshowInterval(Math.min(120, Math.max(1, parsedState.slideshowInterval)));
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    const stateToPersist: PersistedGalleryState = {
      slides,
      slideshowInterval,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToPersist));
  }, [slides, slideshowInterval]);

  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleIntervalChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    if (Number.isNaN(value)) {
      return;
    }

    setSlideshowInterval(Math.min(120, Math.max(1, value)));
  };

  const addImage = async () => {
    if (!selectedFile) {
      return;
    }

    setIsSavingImage(true);

    try {
      const dataUrl = await fileToDataUrl(selectedFile);

      const nextSlide: Slide = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        name: selectedFile.name,
        src: dataUrl,
        link: newLink.trim(),
      };

      setSlides((prev) => [...prev, nextSlide]);
      setSelectedFile(null);
      setNewLink("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } finally {
      setIsSavingImage(false);
    }
  };

  const removeSlide = (id: number) => {
    setSlides((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (currentIndex >= next.length) {
        setCurrentIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    setSlides((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) {
        return prev;
      }

      const reordered = [...prev];
      [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];

      if (currentIndex === index) {
        setCurrentIndex(nextIndex);
      } else if (currentIndex === nextIndex) {
        setCurrentIndex(index);
      }

      return reordered;
    });
  };

  const updateLink = (id: number, value: string) => {
    setSlides((prev) => prev.map((slide) => (slide.id === id ? { ...slide, link: value } : slide)));
  };

  const openFullscreen = (index: number) => {
    setCurrentIndex(index);
    setIsFullscreen(true);
  };

  const showNextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const showPrevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleSwipe = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (slides.length <= 1) {
      return;
    }

    if (info.offset.x > 80) {
      showPrevSlide();
    } else if (info.offset.x < -80) {
      showNextSlide();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-6 md:px-8">
        <header className="space-y-2">
          <p className="text-sm uppercase tracking-[0.24em] text-cyan-300">Gallery Flow</p>
          <h1 className="text-3xl font-bold tracking-tight">Управление изображениями и автопоказ</h1>
          <p className="max-w-3xl text-slate-300">
            Добавляйте картинки, меняйте порядок, открывайте их в полноэкранном режиме и переходите по ссылкам
            прямо из изображения.
          </p>
        </header>

        <main className="grid gap-8 md:grid-cols-[340px_1fr]">
          <section className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/70 p-4">
              <label className="block text-sm text-slate-300">Выберите изображение</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-cyan-400 file:px-3 file:py-2 file:text-slate-900"
              />
              <label className="block text-sm text-slate-300">Ссылка (необязательно)</label>
              <input
                type="url"
                value={newLink}
                onChange={(event) => setNewLink(event.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
              />
              <label className="block text-sm text-slate-300">Интервал автосмены (секунды)</label>
              <input
                type="number"
                min={1}
                max={120}
                value={slideshowInterval}
                onChange={handleIntervalChange}
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={addImage}
                disabled={!selectedFile || isSavingImage}
                className="w-full rounded-md bg-cyan-400 px-3 py-2 font-semibold text-slate-900 transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingImage ? "Сохранение..." : "Добавить изображение"}
              </button>
            </div>

            <p className="text-sm text-slate-400">Всего изображений: {slides.length}</p>
            <p className="text-sm text-slate-400">Текущий интервал: {slideshowInterval} сек.</p>
            <p className="text-sm text-slate-400">Все изменения сохраняются автоматически.</p>
          </section>

          <section className="space-y-4">
            {slides.length === 0 ? (
              <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-700 text-slate-400">
                Добавьте первое изображение, чтобы начать просмотр.
              </div>
            ) : (
              <motion.ul layout className="space-y-3">
                <AnimatePresence initial={false}>
                  {slides.map((slide, index) => (
                    <motion.li
                      layout
                      key={slide.id}
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -24 }}
                      className="grid gap-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3 md:grid-cols-[140px_1fr]"
                    >
                      <button
                        type="button"
                        onClick={() => openFullscreen(index)}
                        className="group relative overflow-hidden rounded-md"
                      >
                        <img
                          src={slide.src}
                          alt={slide.name}
                          className="h-28 w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <span className="absolute inset-0 bg-slate-950/0 transition group-hover:bg-slate-950/30" />
                      </button>

                      <div className="space-y-2">
                        <p className="truncate text-sm font-semibold text-slate-100">{slide.name}</p>
                        <input
                          type="url"
                          value={slide.link}
                          onChange={(event) => updateLink(slide.id, event.target.value)}
                          placeholder="Ссылка для перехода по нажатию"
                          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                        />
                        <div className="flex flex-wrap gap-2 text-sm">
                          <button
                            type="button"
                            onClick={() => moveSlide(index, -1)}
                            disabled={index === 0}
                            className="rounded-md border border-slate-600 px-3 py-1.5 disabled:opacity-40"
                          >
                            Вверх
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSlide(index, 1)}
                            disabled={index === slides.length - 1}
                            className="rounded-md border border-slate-600 px-3 py-1.5 disabled:opacity-40"
                          >
                            Вниз
                          </button>
                          <button
                            type="button"
                            onClick={() => openFullscreen(index)}
                            className="rounded-md border border-cyan-400 px-3 py-1.5 text-cyan-300"
                          >
                            Полный экран
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSlide(slide.id)}
                            className="rounded-md border border-red-500 px-3 py-1.5 text-red-300"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </motion.ul>
            )}
          </section>
        </main>
      </div>

      <AnimatePresence>
        {isFullscreen && currentSlide && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col bg-black"
          >
            <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-300">
              <p>
                {currentIndex + 1} / {slides.length}
              </p>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="rounded-md border border-slate-600 px-3 py-1.5"
              >
                Закрыть
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              <button
                type="button"
                onClick={showPrevSlide}
                className="absolute left-3 z-10 rounded-full border border-slate-600 bg-slate-900/70 px-3 py-2 text-xl"
              >
                ‹
              </button>

              <motion.img
                key={currentSlide.id}
                src={currentSlide.src}
                alt={currentSlide.name}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.35 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.85}
                onDragEnd={handleSwipe}
                onClick={() => {
                  if (currentSlide.link.trim()) {
                    setWebViewUrl(currentSlide.link.trim());
                  }
                }}
                className="h-full w-full cursor-pointer object-contain"
              />

              <button
                type="button"
                onClick={showNextSlide}
                className="absolute right-3 z-10 rounded-full border border-slate-600 bg-slate-900/70 px-3 py-2 text-xl"
              >
                ›
              </button>

              <p className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 rounded-md bg-black/60 px-4 py-2 text-center text-sm text-slate-100">
                Хотите получить дополнительную информацию, нажмите изображение.
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {webViewUrl && (
          <motion.section
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-slate-950"
          >
            <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3 text-sm">
              <p className="truncate pr-4 text-slate-300">{webViewUrl}</p>
              <button
                type="button"
                onClick={() => setWebViewUrl("")}
                className="rounded-md border border-cyan-400 px-3 py-1.5 text-cyan-300"
              >
                Назад к картинкам
              </button>
            </div>
            <iframe title="Встроенный сайт" src={webViewUrl} className="h-[calc(100%-53px)] w-full" />
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
