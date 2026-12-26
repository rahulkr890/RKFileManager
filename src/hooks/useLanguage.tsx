import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export const APP_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number]["code"];

const LANGUAGE_STORAGE_KEY = "rk-filestorage-language";
const translationColumns = ["es", "fr", "de", "pt", "it", "ja", "zh", "hi", "ar"] as const;
type TranslationRow = readonly [string, string, string, string, string, string, string, string, string];

const translations: Record<string, TranslationRow> = {
  "Storage": ["Almacenamiento", "Stockage", "Speicher", "Armazenamento", "Archiviazione", "ストレージ", "存储", "स्टोरेज", "التخزين"],
  "Overview": ["Resumen", "Vue d’ensemble", "Übersicht", "Visão geral", "Panoramica", "概要", "概览", "अवलोकन", "نظرة عامة"],
  "ON-DEVICE": ["EN EL DISPOSITIVO", "SUR L’APPAREIL", "LOKAL", "NO DISPOSITIVO", "SUL DISPOSITIVO", "端末内", "本机", "डिवाइस पर", "على الجهاز"],
  "Color theme": ["Tema de color", "Thème de couleur", "Farbschema", "Tema de cor", "Tema colore", "カラーテーマ", "颜色主题", "रंग थीम", "سمة اللون"],
  "Refresh scan": ["Actualizar análisis", "Actualiser l’analyse", "Scan aktualisieren", "Atualizar verificação", "Aggiorna scansione", "スキャンを更新", "刷新扫描", "स्कैन रीफ़्रेश करें", "تحديث الفحص"],
  "Search languages…": ["Buscar idiomas…", "Rechercher des langues…", "Sprachen suchen…", "Pesquisar idiomas…", "Cerca lingue…", "言語を検索…", "搜索语言…", "भाषाएँ खोजें…", "ابحث عن اللغات…"],
  "No languages found": ["No se encontraron idiomas", "Aucune langue trouvée", "Keine Sprachen gefunden", "Nenhum idioma encontrado", "Nessuna lingua trovata", "言語が見つかりません", "未找到语言", "कोई भाषा नहीं मिली", "لم يتم العثور على لغات"],
  "YOUR WORKSPACE": ["TU ESPACIO DE TRABAJO", "VOTRE ESPACE DE TRAVAIL", "IHR ARBEITSBEREICH", "SEU ESPAÇO DE TRABALHO", "IL TUO SPAZIO DI LAVORO", "ワークスペース", "你的工作区", "आपका कार्यक्षेत्र", "مساحة عملك"],
  "Storage overview": ["Resumen del almacenamiento", "Vue d’ensemble du stockage", "Speicherübersicht", "Visão geral do armazenamento", "Panoramica dello spazio", "ストレージの概要", "存储概览", "स्टोरेज का अवलोकन", "نظرة عامة على التخزين"],
  "Your drives, files, and storage activity in one place.": ["Tus unidades, archivos y actividad de almacenamiento en un solo lugar.", "Vos lecteurs, fichiers et activité de stockage au même endroit.", "Laufwerke, Dateien und Speicheraktivitäten an einem Ort.", "Seus discos, arquivos e atividades de armazenamento em um só lugar.", "Unità, file e attività di archiviazione in un unico posto.", "ドライブ、ファイル、ストレージの状況を一か所で確認できます。", "在此查看你的驱动器、文件和存储活动。", "आपकी ड्राइव, फ़ाइलें और स्टोरेज गतिविधि एक ही जगह।", "محركاتك وملفاتك ونشاط التخزين في مكان واحد."],
  "Scanning": ["Analizando", "Analyse en cours", "Wird gescannt", "Verificando", "Scansione in corso", "スキャン中", "正在扫描", "स्कैन हो रहा है", "جارٍ الفحص"],
  "Index up to date": ["Índice actualizado", "Index à jour", "Index aktuell", "Índice atualizado", "Indice aggiornato", "インデックスは最新です", "索引已是最新", "इंडेक्स अप-टू-डेट है", "الفهرس محدّث"],
  "Ready to scan": ["Listo para analizar", "Prêt à analyser", "Bereit zum Scannen", "Pronto para verificar", "Pronto per la scansione", "スキャンする準備ができました", "准备扫描", "स्कैन के लिए तैयार", "جاهز للفحص"],
  "LIBRARY": ["BIBLIOTECA", "BIBLIOTHÈQUE", "BIBLIOTHEK", "BIBLIOTECA", "LIBRERIA", "ライブラリ", "媒体库", "लाइब्रेरी", "المكتبة"],
  "All files": ["Todos los archivos", "Tous les fichiers", "Alle Dateien", "Todos os arquivos", "Tutti i file", "すべてのファイル", "所有文件", "सभी फ़ाइलें", "كل الملفات"],
  "Video": ["Vídeo", "Vidéo", "Video", "Vídeo", "Video", "動画", "视频", "वीडियो", "فيديو"],
  "Audio": ["Audio", "Audio", "Audio", "Áudio", "Audio", "音声", "音频", "ऑडियो", "صوت"],
  "Images": ["Imágenes", "Images", "Bilder", "Imagens", "Immagini", "画像", "图片", "चित्र", "صور"],
  "Documents": ["Documentos", "Documents", "Dokumente", "Documentos", "Documenti", "ドキュメント", "文档", "दस्तावेज़", "مستندات"],
  "Other": ["Otros", "Autres", "Andere", "Outros", "Altro", "その他", "其他", "अन्य", "أخرى"],
  "SAFETY": ["SEGURIDAD", "SÉCURITÉ", "SICHERHEIT", "SEGURANÇA", "SICUREZZA", "保護", "安全", "सुरक्षा", "الأمان"],
  "Protected files": ["Archivos protegidos", "Fichiers protégés", "Geschützte Dateien", "Arquivos protegidos", "File protetti", "保護されたファイル", "受保护的文件", "सुरक्षित फ़ाइलें", "الملفات المحمية"],
  "Cannot be deleted": ["No se pueden eliminar", "Ne peuvent pas être supprimés", "Können nicht gelöscht werden", "Não podem ser excluídos", "Non possono essere eliminati", "削除できません", "无法删除", "हटाया नहीं जा सकता", "لا يمكن حذفها"],
  "LOCAL INDEX · PRIVATE": ["ÍNDICE LOCAL · PRIVADO", "INDEX LOCAL · PRIVÉ", "LOKALER INDEX · PRIVAT", "ÍNDICE LOCAL · PRIVADO", "INDICE LOCALE · PRIVATO", "ローカルインデックス · 非公開", "本地索引 · 私密", "स्थानीय इंडेक्स · निजी", "فهرس محلي · خاص"],
  "FILES INDEXED": ["ARCHIVOS INDEXADOS", "FICHIERS INDEXÉS", "DATEIEN INDEXIERT", "ARQUIVOS INDEXADOS", "FILE INDICIZZATI", "インデックス済みファイル", "已编入索引的文件", "इंडेक्स की गई फ़ाइलें", "الملفات المفهرسة"],
  "From latest scan": ["Del último análisis", "De la dernière analyse", "Aus dem letzten Scan", "Da última verificação", "Dall’ultima scansione", "最新のスキャン", "来自最近扫描", "पिछले स्कैन से", "من آخر فحص"],
  "Scan to build your index": ["Analiza para crear tu índice", "Analysez pour créer votre index", "Scannen, um den Index zu erstellen", "Verifique para criar seu índice", "Scansiona per creare l’indice", "スキャンしてインデックスを作成", "扫描以建立索引", "इंडेक्स बनाने के लिए स्कैन करें", "افحص لإنشاء فهرسك"],
  "SPACE MAPPED": ["ESPACIO MAPEADO", "ESPACE CARTOGRAPHIÉ", "ERFASSTER SPEICHER", "ESPAÇO MAPEADO", "SPAZIO MAPPATO", "マップ済み容量", "已映射空间", "मैप किया गया स्थान", "المساحة المحصاة"],
  "Across indexed files": ["En todos los archivos indexados", "Sur les fichiers indexés", "Über alle indexierten Dateien", "Em todos os arquivos indexados", "Su tutti i file indicizzati", "インデックス済みファイルの合計", "所有已索引文件", "इंडेक्स की गई फ़ाइलों में", "عبر الملفات المفهرسة"],
  "AUDIO + VIDEO": ["AUDIO + VÍDEO", "AUDIO + VIDÉO", "AUDIO + VIDEO", "ÁUDIO + VÍDEO", "AUDIO + VIDEO", "音声 + 動画", "音频 + 视频", "ऑडियो + वीडियो", "صوت + فيديو"],
  "of media": ["de contenido", "de médias", "Medien", "de mídia", "di contenuti", "のメディア", "媒体", "मीडिया में से", "من الوسائط"],
  "PROTECTED": ["PROTEGIDOS", "PROTÉGÉS", "GESCHÜTZT", "PROTEGIDOS", "PROTETTI", "保護済み", "受保护", "सुरक्षित", "محمي"],
  "Shielded from deletion": ["Protegidos contra eliminación", "Protégés contre la suppression", "Vor dem Löschen geschützt", "Protegidos contra exclusão", "Protetti dall’eliminazione", "削除から保護", "防止删除", "हटाए जाने से सुरक्षित", "محمي من الحذف"],
  "Available drives": ["Unidades disponibles", "Lecteurs disponibles", "Verfügbare Laufwerke", "Discos disponíveis", "Unità disponibili", "利用可能なドライブ", "可用驱动器", "उपलब्ध ड्राइव", "محركات الأقراص المتاحة"],
  "Select a drive to set it as the scan location.": ["Selecciona una unidad como ubicación del análisis.", "Sélectionnez un lecteur comme emplacement d’analyse.", "Wählen Sie ein Laufwerk als Scan-Speicherort.", "Selecione um disco como local da verificação.", "Seleziona un’unità per la scansione.", "スキャン先のドライブを選択してください。", "选择一个驱动器作为扫描位置。", "स्कैन स्थान के लिए ड्राइव चुनें।", "اختر محركًا ليكون موقع الفحص."],
  "Loading…": ["Cargando…", "Chargement…", "Wird geladen…", "Carregando…", "Caricamento…", "読み込み中…", "正在加载…", "लोड हो रहा है…", "جارٍ التحميل…"],
  "mounted": ["montadas", "montés", "eingebunden", "montados", "montate", "マウント済み", "已挂载", "माउंटेड", "متصل"],
  "REMOVABLE": ["EXTRAÍBLE", "AMOVIBLE", "WECHSELMEDIUM", "REMOVÍVEL", "RIMOVIBILE", "リムーバブル", "可移动", "हटाने योग्य", "قابل للإزالة"],
  " used": [" usado", " utilisés", " verwendet", " usado", " utilizzati", " 使用済み", " 已用", " उपयोग किया", " مستخدم"],
  " free": [" libres", " libres", " frei", " livres", " liberi", " 空き", " 可用", " खाली", " متاح"],
  " total": [" en total", " au total", " insgesamt", " no total", " totali", " 合計", " 总计", " कुल", " إجمالي"],
  "Discovering mounted drives…": ["Buscando unidades montadas…", "Recherche des lecteurs montés…", "Eingebundene Laufwerke werden gesucht…", "Procurando discos montados…", "Ricerca delle unità montate…", "マウント済みドライブを確認中…", "正在查找已挂载的驱动器…", "माउंटेड ड्राइव खोजी जा रही हैं…", "جارٍ اكتشاف محركات الأقراص المتصلة…"],
  "No mounted drives are currently available.": ["No hay unidades montadas disponibles.", "Aucun lecteur monté n’est disponible.", "Derzeit sind keine Laufwerke eingebunden.", "Não há discos montados disponíveis.", "Nessuna unità montata disponibile.", "現在利用できるドライブはありません。", "当前没有可用的已挂载驱动器。", "अभी कोई माउंटेड ड्राइव उपलब्ध नहीं है।", "لا توجد محركات أقراص متصلة حاليًا."],
  "Choose what to explore": ["Elige qué explorar", "Choisissez quoi explorer", "Wählen Sie, was erkundet werden soll", "Escolha o que explorar", "Scegli cosa esplorare", "スキャン対象を選択", "选择要浏览的内容", "चुनें कि क्या एक्सप्लोर करना है", "اختر ما تريد استكشافه"],
  "Start with your home folder or scan all accessible storage.": ["Empieza por tu carpeta personal o analiza todo el almacenamiento accesible.", "Commencez par votre dossier personnel ou analysez tout le stockage accessible.", "Beginnen Sie mit Ihrem Benutzerordner oder scannen Sie alle zugänglichen Speicherorte.", "Comece pela sua pasta pessoal ou verifique todo o armazenamento acessível.", "Inizia dalla cartella home o scansiona tutto lo spazio accessibile.", "ホームフォルダーから開始するか、アクセス可能なストレージをスキャンします。", "从主文件夹开始，或扫描所有可访问的存储空间。", "अपने होम फ़ोल्डर से शुरू करें या सभी सुलभ स्टोरेज स्कैन करें।", "ابدأ بمجلدك الرئيسي أو افحص كل وحدات التخزين المتاحة."],
  "Choose a folder path": ["Elige la ruta de una carpeta", "Choisissez le chemin d’un dossier", "Ordnerpfad auswählen", "Escolha o caminho de uma pasta", "Scegli il percorso di una cartella", "フォルダーパスを選択", "选择文件夹路径", "फ़ोल्डर पथ चुनें", "اختر مسار مجلد"],
  "Browse": ["Explorar", "Parcourir", "Durchsuchen", "Procurar", "Sfoglia", "参照", "浏览", "ब्राउज़ करें", "استعراض"],
  "Scan folder": ["Analizar carpeta", "Analyser le dossier", "Ordner scannen", "Verificar pasta", "Scansiona cartella", "フォルダーをスキャン", "扫描文件夹", "फ़ोल्डर स्कैन करें", "افحص المجلد"],
  "Scan all storage": ["Analizar todo el almacenamiento", "Analyser tout le stockage", "Gesamten Speicher scannen", "Verificar todo o armazenamento", "Scansiona tutto lo spazio", "すべてのストレージをスキャン", "扫描所有存储", "सारा स्टोरेज स्कैन करें", "افحص كل وحدات التخزين"],
  "File explorer": ["Explorador de archivos", "Explorateur de fichiers", "Datei-Explorer", "Explorador de arquivos", "Esplora file", "ファイルエクスプローラー", "文件浏览器", "फ़ाइल एक्सप्लोरर", "مستكشف الملفات"],
  "Search files or paths": ["Buscar archivos o rutas", "Rechercher des fichiers ou chemins", "Dateien oder Pfade suchen", "Pesquisar arquivos ou caminhos", "Cerca file o percorsi", "ファイルやパスを検索", "搜索文件或路径", "फ़ाइलें या पथ खोजें", "ابحث عن الملفات أو المسارات"],
  "Sort files": ["Ordenar archivos", "Trier les fichiers", "Dateien sortieren", "Ordenar arquivos", "Ordina file", "ファイルを並べ替え", "排序文件", "फ़ाइलें क्रमबद्ध करें", "ترتيب الملفات"],
  "Name": ["Nombre", "Nom", "Name", "Nome", "Nome", "名前", "名称", "नाम", "الاسم"],
  "Type": ["Tipo", "Type", "Typ", "Tipo", "Tipo", "種類", "类型", "प्रकार", "النوع"],
  "Modified": ["Modificado", "Modifié", "Geändert", "Modificado", "Modificato", "更新日時", "修改时间", "संशोधित", "تاريخ التعديل"],
  "Size": ["Tamaño", "Taille", "Größe", "Tamanho", "Dimensione", "サイズ", "大小", "आकार", "الحجم"],
  "Safety": ["Seguridad", "Sécurité", "Sicherheit", "Segurança", "Sicurezza", "保護", "安全", "सुरक्षा", "الأمان"],
  "selected": ["seleccionados", "sélectionnés", "ausgewählt", "selecionados", "selezionati", "件を選択", "已选择", "चयनित", "محدد"],
  "protected": ["protegidos", "protégés", "geschützt", "protegidos", "protetti", "件を保護", "已保护", "सुरक्षित", "محمي"],
  "Show in folder": ["Mostrar en carpeta", "Afficher dans le dossier", "Im Ordner anzeigen", "Mostrar na pasta", "Mostra nella cartella", "フォルダーに表示", "在文件夹中显示", "फ़ोल्डर में दिखाएँ", "إظهار في المجلد"],
  "Open": ["Abrir", "Ouvrir", "Öffnen", "Abrir", "Apri", "開く", "打开", "खोलें", "فتح"],
  "Delete": ["Eliminar", "Supprimer", "Löschen", "Excluir", "Elimina", "削除", "删除", "हटाएँ", "حذف"],
  "Clear": ["Borrar", "Effacer", "Leeren", "Limpar", "Pulisci", "クリア", "清除", "साफ़ करें", "مسح"],
  "Protected files cannot be deleted": ["Los archivos protegidos no se pueden eliminar", "Les fichiers protégés ne peuvent pas être supprimés", "Geschützte Dateien können nicht gelöscht werden", "Arquivos protegidos não podem ser excluídos", "I file protetti non possono essere eliminati", "保護されたファイルは削除できません", "受保护的文件无法删除", "सुरक्षित फ़ाइलें हटाई नहीं जा सकतीं", "لا يمكن حذف الملفات المحمية"],
  "Delete selected unprotected files": ["Eliminar archivos seleccionados sin protección", "Supprimer les fichiers sélectionnés non protégés", "Ausgewählte ungeschützte Dateien löschen", "Excluir arquivos desprotegidos selecionados", "Elimina i file selezionati non protetti", "選択した未保護ファイルを削除", "删除所选未受保护的文件", "चयनित असुरक्षित फ़ाइलें हटाएँ", "حذف الملفات المحددة غير المحمية"],
  "NAME": ["NOMBRE", "NOM", "NAME", "NOME", "NOME", "名前", "名称", "नाम", "الاسم"],
  "TYPE": ["TIPO", "TYPE", "TYP", "TIPO", "TIPO", "種類", "类型", "प्रकार", "النوع"],
  "MODIFIED": ["MODIFICADO", "MODIFIÉ", "GEÄNDERT", "MODIFICADO", "MODIFICATO", "更新日時", "修改时间", "संशोधित", "التعديل"],
  "SIZE": ["TAMAÑO", "TAILLE", "GRÖSSE", "TAMANHO", "DIMENSIONE", "サイズ", "大小", "आकार", "الحجم"],
  "No matching files": ["No hay archivos coincidentes", "Aucun fichier correspondant", "Keine passenden Dateien", "Nenhum arquivo correspondente", "Nessun file corrispondente", "一致するファイルがありません", "没有匹配的文件", "कोई मेल खाती फ़ाइल नहीं", "لا توجد ملفات مطابقة"],
  "Your storage is waiting": ["Tu almacenamiento te espera", "Votre stockage vous attend", "Ihr Speicher wartet", "Seu armazenamento está aguardando", "Il tuo spazio ti aspetta", "ストレージの準備ができています", "存储空间已就绪", "आपका स्टोरेज तैयार है", "وحدات التخزين جاهزة"],
  "Try a different search or category.": ["Prueba otra búsqueda o categoría.", "Essayez une autre recherche ou catégorie.", "Versuchen Sie eine andere Suche oder Kategorie.", "Tente outra pesquisa ou categoria.", "Prova un’altra ricerca o categoria.", "別の検索語またはカテゴリをお試しください。", "请尝试其他搜索内容或类别。", "कोई दूसरा खोज शब्द या श्रेणी आज़माएँ।", "جرّب بحثًا أو فئة أخرى."],
  "Choose a folder above to build your private, on-device index.": ["Elige una carpeta para crear tu índice privado en el dispositivo.", "Choisissez un dossier pour créer votre index privé sur l’appareil.", "Wählen Sie oben einen Ordner für Ihren privaten lokalen Index.", "Escolha uma pasta acima para criar seu índice privado no dispositivo.", "Scegli una cartella per creare l’indice privato sul dispositivo.", "上のフォルダーを選択して端末内に非公開インデックスを作成します。", "选择上方文件夹以建立本机私密索引。", "डिवाइस पर निजी इंडेक्स बनाने के लिए ऊपर फ़ोल्डर चुनें।", "اختر مجلدًا أعلاه لإنشاء فهرس خاص على جهازك."],
  "Scan home folder": ["Analizar carpeta personal", "Analyser le dossier personnel", "Benutzerordner scannen", "Verificar pasta pessoal", "Scansiona cartella home", "ホームフォルダーをスキャン", "扫描主文件夹", "होम फ़ोल्डर स्कैन करें", "افحص المجلد الرئيسي"],
  "QUICK VIEW": ["VISTA RÁPIDA", "APERÇU RAPIDE", "KURZANSICHT", "VISUALIZAÇÃO RÁPIDA", "ANTEPRIMA", "クイックビュー", "快速查看", "त्वरित दृश्य", "عرض سريع"],
  "File details": ["Detalles del archivo", "Détails du fichier", "Dateidetails", "Detalhes do arquivo", "Dettagli file", "ファイルの詳細", "文件详情", "फ़ाइल विवरण", "تفاصيل الملف"],
  "Close preview": ["Cerrar vista previa", "Fermer l’aperçu", "Vorschau schließen", "Fechar visualização", "Chiudi anteprima", "プレビューを閉じる", "关闭预览", "पूर्वावलोकन बंद करें", "إغلاق المعاينة"],
  "Protected": ["Protegido", "Protégé", "Geschützt", "Protegido", "Protetto", "保護済み", "受保护", "सुरक्षित", "محمي"],
  "Unprotected": ["Sin protección", "Non protégé", "Ungeschützt", "Desprotegido", "Non protetto", "未保護", "未受保护", "असुरक्षित", "غير محمي"],
  "Open file": ["Abrir archivo", "Ouvrir le fichier", "Datei öffnen", "Abrir arquivo", "Apri file", "ファイルを開く", "打开文件", "फ़ाइल खोलें", "فتح الملف"],
  "Remove protection": ["Quitar protección", "Retirer la protection", "Schutz entfernen", "Remover proteção", "Rimuovi protezione", "保護を解除", "取消保护", "सुरक्षा हटाएँ", "إزالة الحماية"],
  "Protect from deletion": ["Proteger contra eliminación", "Protéger contre la suppression", "Vor dem Löschen schützen", "Proteger contra exclusão", "Proteggi dall’eliminazione", "削除から保護", "防止删除", "हटाए जाने से सुरक्षित करें", "حماية من الحذف"],
  "DELETION OPTIONS": ["OPCIONES DE ELIMINACIÓN", "OPTIONS DE SUPPRESSION", "LÖSCHOPTIONEN", "OPÇÕES DE EXCLUSÃO", "OPZIONI DI ELIMINAZIONE", "削除オプション", "删除选项", "हटाने के विकल्प", "خيارات الحذف"],
  "Protected items are excluded and cannot be deleted.": ["Los elementos protegidos se excluyen y no se pueden eliminar.", "Les éléments protégés sont exclus et ne peuvent pas être supprimés.", "Geschützte Elemente werden ausgeschlossen und können nicht gelöscht werden.", "Itens protegidos são excluídos e não podem ser removidos.", "Gli elementi protetti sono esclusi e non possono essere eliminati.", "保護された項目は除外され、削除できません。", "受保护的项目会被排除，无法删除。", "सुरक्षित आइटम शामिल नहीं हैं और हटाए नहीं जा सकते।", "تُستثنى العناصر المحمية ولا يمكن حذفها."],
  "Choose how these files should be removed. This action only applies to the selected files.": ["Elige cómo eliminar estos archivos. Esta acción solo afecta a los archivos seleccionados.", "Choisissez comment supprimer ces fichiers. Cette action concerne uniquement les fichiers sélectionnés.", "Wählen Sie, wie diese Dateien entfernt werden. Dies betrifft nur die ausgewählten Dateien.", "Escolha como remover estes arquivos. Esta ação se aplica apenas aos arquivos selecionados.", "Scegli come rimuovere questi file. L’azione riguarda solo i file selezionati.", "ファイルの削除方法を選択してください。この操作は選択したファイルにのみ適用されます。", "选择这些文件的移除方式。此操作仅适用于所选文件。", "चुनें कि इन फ़ाइलों को कैसे हटाना है। यह केवल चयनित फ़ाइलों पर लागू होता है।", "اختر طريقة إزالة هذه الملفات. ينطبق هذا الإجراء على الملفات المحددة فقط."],
  "will stay untouched.": ["no se modificarán.", "resteront intacts.", "bleiben unverändert.", "permanecerão intactos.", "resteranno intatti.", "は変更されません。", "将保持不变。", "अछूती रहेंगी।", "ستبقى دون تغيير."],
  "Move to Trash": ["Mover a la papelera", "Déplacer dans la corbeille", "In den Papierkorb verschieben", "Mover para a lixeira", "Sposta nel cestino", "ゴミ箱に移動", "移至回收站", "ट्रैश में ले जाएँ", "نقل إلى سلة المهملات"],
  "Recoverable from your system’s Trash.": ["Se puede recuperar de la papelera del sistema.", "Récupérable depuis la corbeille du système.", "Aus dem System-Papierkorb wiederherstellbar.", "Recuperável na lixeira do sistema.", "Recuperabile dal cestino di sistema.", "システムのゴミ箱から復元できます。", "可从系统回收站恢复。", "सिस्टम के ट्रैश से वापस पाया जा सकता है।", "يمكن استعادته من سلة مهملات النظام."],
  "Delete permanently": ["Eliminar permanentemente", "Supprimer définitivement", "Dauerhaft löschen", "Excluir permanentemente", "Elimina definitivamente", "完全に削除", "永久删除", "स्थायी रूप से हटाएँ", "حذف نهائيًا"],
  "Cannot be recovered after deletion.": ["No se podrá recuperar después de eliminarlo.", "Ne peut pas être récupéré après suppression.", "Nach dem Löschen nicht wiederherstellbar.", "Não poderá ser recuperado após a exclusão.", "Non può essere recuperato dopo l’eliminazione.", "削除後は復元できません。", "删除后无法恢复。", "हटाने के बाद वापस नहीं पाया जा सकता।", "لا يمكن استعادته بعد الحذف."],
  "Working…": ["Procesando…", "Traitement…", "Wird verarbeitet…", "Processando…", "Operazione in corso…", "処理中…", "处理中…", "काम हो रहा है…", "جارٍ العمل…"],
  "Cancel": ["Cancelar", "Annuler", "Abbrechen", "Cancelar", "Annulla", "キャンセル", "取消", "रद्द करें", "إلغاء"],
  "Partial scan": ["Análisis parcial", "Analyse partielle", "Teilweiser Scan", "Verificação parcial", "Scansione parziale", "一部のスキャン", "部分扫描", "आंशिक स्कैन", "فحص جزئي"],
  "Details": ["Detalles", "Détails", "Details", "Detalhes", "Dettagli", "詳細", "详情", "विवरण", "التفاصيل"],
  "INDEXING YOUR STORAGE": ["INDEXANDO TU ALMACENAMIENTO", "INDEXATION DU STOCKAGE", "SPEICHER WIRD INDEXIERT", "INDEXANDO SEU ARMAZENAMENTO", "INDICIZZAZIONE ARCHIVIAZIONE", "ストレージをインデックス中", "正在为存储建立索引", "आपके स्टोरेज को इंडेक्स किया जा रहा है", "جارٍ فهرسة وحدة التخزين"],
  " found": [" encontrados", " trouvés", " gefunden", " encontrados", " trovati", " 件を検出", " 个已找到", " मिले", " تم العثور عليها"],
  "Storage summary": ["Resumen del almacenamiento", "Résumé du stockage", "Speicherübersicht", "Resumo do armazenamento", "Riepilogo archiviazione", "ストレージの概要", "存储摘要", "स्टोरेज सारांश", "ملخص التخزين"],
  "Scan storage": ["Analizar almacenamiento", "Analyser le stockage", "Speicher scannen", "Verificar armazenamento", "Scansiona archiviazione", "ストレージをスキャン", "扫描存储", "स्टोरेज स्कैन करें", "فحص وحدة التخزين"],
  "Available storage volumes": ["Volúmenes de almacenamiento disponibles", "Volumes de stockage disponibles", "Verfügbare Speichervolumes", "Volumes de armazenamento disponíveis", "Volumi di archiviazione disponibili", "利用可能なストレージボリューム", "可用存储卷", "उपलब्ध स्टोरेज वॉल्यूम", "وحدات التخزين المتاحة"],
  "File inventory": ["Inventario de archivos", "Inventaire des fichiers", "Dateibestand", "Inventário de arquivos", "Inventario file", "ファイル一覧", "文件清单", "फ़ाइल सूची", "قائمة الملفات"],
  "File preview": ["Vista previa del archivo", "Aperçu du fichier", "Dateivorschau", "Visualização do arquivo", "Anteprima file", "ファイルプレビュー", "文件预览", "फ़ाइल पूर्वावलोकन", "معاينة الملف"],
  "Language": ["Idioma", "Langue", "Sprache", "Idioma", "Lingua", "言語", "语言", "भाषा", "اللغة"],
  "STORAGE INTELLIGENCE": ["INTELIGENCIA DE ALMACENAMIENTO", "INTELLIGENCE DE STOCKAGE", "SPEICHERINTELLIGENZ", "INTELIGÊNCIA DE ARMAZENAMENTO", "INTELLIGENZA DI ARCHIVIAZIONE", "ストレージインテリジェンス", "存储智能", "स्टोरेज इंटेलिजेंस", "ذكاء التخزين"],
  "File categories": ["Categorías de archivos", "Catégories de fichiers", "Dateikategorien", "Categorias de arquivos", "Categorie file", "ファイルカテゴリ", "文件类别", "फ़ाइल श्रेणियाँ", "فئات الملفات"],
  "storage used": ["almacenamiento usado", "stockage utilisé", "Speicher verwendet", "armazenamento usado", "spazio utilizzato", "使用済み容量", "已用存储", "स्टोरेज उपयोग किया", "مساحة مستخدمة"],
  "nearly full": ["casi llena", "presque plein", "fast voll", "quase cheio", "quasi piena", "ほぼいっぱい", "即将用满", "लगभग भर गई", "شبه ممتلئ"],
  "Folder path to scan": ["Ruta de carpeta para analizar", "Chemin du dossier à analyser", "Zu scannender Ordnerpfad", "Caminho da pasta para verificar", "Percorso cartella da scansionare", "スキャンするフォルダーパス", "要扫描的文件夹路径", "स्कैन करने के लिए फ़ोल्डर पथ", "مسار المجلد المراد فحصه"],
  "Dismiss error": ["Descartar error", "Ignorer l’erreur", "Fehler schließen", "Dispensar erro", "Ignora errore", "エラーを閉じる", "关闭错误", "गड़बड़ी हटाएँ", "تجاهل الخطأ"],
  "Dismiss notice": ["Descartar aviso", "Ignorer la notification", "Hinweis schließen", "Dispensar aviso", "Ignora avviso", "通知を閉じる", "关闭通知", "सूचना हटाएँ", "تجاهل الإشعار"],
  "paths could not be read. You may need to grant access to some folders.": ["rutas no se pudieron leer. Es posible que debas conceder acceso a algunas carpetas.", "chemins n’ont pas pu être lus. Vous devrez peut-être autoriser l’accès à certains dossiers.", "Pfade konnten nicht gelesen werden. Möglicherweise müssen Sie Zugriff auf Ordner gewähren.", "caminhos não puderam ser lidos. Talvez seja necessário conceder acesso a algumas pastas.", "percorsi non leggibili. Potrebbe essere necessario autorizzare l’accesso ad alcune cartelle.", "個のパスを読み取れませんでした。一部のフォルダーへのアクセス許可が必要な場合があります。", "个路径无法读取。你可能需要授予某些文件夹访问权限。", "पथ पढ़े नहीं जा सके। कुछ फ़ोल्डरों की अनुमति देनी पड़ सकती है।", "تعذرت قراءة المسارات. قد تحتاج إلى منح إذن الوصول لبعض المجلدات."],
  "item": ["elemento", "élément", "Element", "item", "elemento", "件", "项", "आइटम", "عنصر"],
  "items": ["elementos", "éléments", "Elemente", "itens", "elementi", "件", "项", "आइटम", "عناصر"],
  "Updating…": ["Actualizando…", "Mise à jour…", "Wird aktualisiert…", "Atualizando…", "Aggiornamento…", "更新中…", "正在更新…", "अपडेट हो रहा है…", "جارٍ التحديث…"],
  "Sort by": ["Ordenar por", "Trier par", "Sortieren nach", "Ordenar por", "Ordina per", "並べ替え:", "排序依据", "इसके अनुसार क्रमबद्ध करें", "ترتيب حسب"],
  "Select all visible files": ["Seleccionar todos los archivos visibles", "Sélectionner tous les fichiers visibles", "Alle sichtbaren Dateien auswählen", "Selecionar todos os arquivos visíveis", "Seleziona tutti i file visibili", "表示中のすべてのファイルを選択", "选择所有可见文件", "सभी दिखाई देने वाली फ़ाइलें चुनें", "تحديد كل الملفات الظاهرة"],
  "Select": ["Seleccionar", "Sélectionner", "Auswählen", "Selecionar", "Seleziona", "選択", "选择", "चुनें", "تحديد"],
  "Unprotect": ["Desproteger", "Déprotéger", "Schutz aufheben", "Desproteger", "Rimuovi protezione", "保護を解除", "取消保护", "असुरक्षित करें", "إلغاء الحماية"],
  "Protect": ["Proteger", "Protéger", "Schützen", "Proteger", "Proteggi", "保護", "保护", "सुरक्षित करें", "حماية"],
  "Actions": ["Acciones", "Actions", "Aktionen", "Ações", "Azioni", "操作", "操作", "कार्रवाई", "إجراءات"],
  "Image": ["Imagen", "Image", "Bild", "Imagem", "Immagine", "画像", "图片", "चित्र", "صورة"],
  "Document": ["Documento", "Document", "Dokument", "Documento", "Documento", "ドキュメント", "文档", "दस्तावेज़", "مستند"],
  "Close dialog": ["Cerrar diálogo", "Fermer la boîte de dialogue", "Dialog schließen", "Fechar diálogo", "Chiudi finestra", "ダイアログを閉じる", "关闭对话框", "संवाद बंद करें", "إغلاق مربع الحوار"],
  "Remove {count} files?": ["¿Eliminar {count} archivos?", "Supprimer {count} fichiers ?", "{count} Dateien entfernen?", "Remover {count} arquivos?", "Rimuovere {count} file?", "{count} 件のファイルを削除しますか？", "移除 {count} 个文件？", "{count} फ़ाइलें हटाएँ?", "إزالة {count} ملفات؟"],
  "{count} protected files will stay untouched.": ["Los {count} archivos protegidos no se modificarán.", "Les {count} fichiers protégés resteront intacts.", "{count} geschützte Dateien bleiben unverändert.", "{count} arquivos protegidos permanecerão intactos.", "{count} file protetti resteranno intatti.", "保護された {count} 件のファイルは変更されません。", "{count} 个受保护的文件将保持不变。", "{count} सुरक्षित फ़ाइलें अछूती रहेंगी।", "ستبقى الملفات المحمية ({count}) دون تغيير."],
  "Language picker": ["Selector de idioma", "Sélecteur de langue", "Sprachauswahl", "Seletor de idioma", "Selettore lingua", "言語選択", "语言选择器", "भाषा चयन", "محدد اللغة"],
  "Language options": ["Opciones de idioma", "Options de langue", "Sprachoptionen", "Opções de idioma", "Opzioni lingua", "言語オプション", "语言选项", "भाषा विकल्प", "خيارات اللغة"],
  "Language search": ["Búsqueda de idioma", "Recherche de langue", "Sprachsuche", "Pesquisa de idioma", "Ricerca lingua", "言語検索", "语言搜索", "भाषा खोज", "بحث اللغة"],
  "ENCRYPTION NOT REQUIRED · LOCAL ONLY": ["NO SE REQUIERE CIFRADO · SOLO LOCAL", "CHIFFREMENT INUTILE · LOCAL UNIQUEMENT", "KEINE VERSCHLÜSSELUNG NÖTIG · NUR LOKAL", "CRIPTOGRAFIA NÃO NECESSÁRIA · SOMENTE LOCAL", "NESSUNA CRITTOGRAFIA · SOLO LOCALE", "暗号化不要 · ローカルのみ", "无需加密 · 仅本地", "एन्क्रिप्शन आवश्यक नहीं · केवल स्थानीय", "التشفير غير مطلوب · محلي فقط"],
  "Filesystem access is controlled by your operating system": ["El acceso al sistema de archivos lo controla tu sistema operativo", "L’accès au système de fichiers est contrôlé par votre système d’exploitation", "Der Dateisystemzugriff wird vom Betriebssystem kontrolliert", "O acesso ao sistema de arquivos é controlado pelo sistema operacional", "L’accesso al file system è controllato dal sistema operativo", "ファイルシステムへのアクセスはOSによって管理されます", "文件系统访问由操作系统控制", "फ़ाइल सिस्टम एक्सेस आपके ऑपरेटिंग सिस्टम द्वारा नियंत्रित है", "يتحكم نظام التشغيل في الوصول إلى نظام الملفات"],
  "Scanning…": ["Analizando…", "Analyse en cours…", "Wird gescannt…", "Verificando…", "Scansione…", "スキャン中…", "正在扫描…", "स्कैन हो रहा है…", "جارٍ الفحص…"],
  "USER NOTICE": ["AVISO PARA EL USUARIO", "AVIS À L’UTILISATEUR", "BENUTZERHINWEIS", "AVISO AO USUÁRIO", "AVVISO PER L’UTENTE", "ユーザーへの注意", "用户须知", "उपयोगकर्ता सूचना", "إشعار للمستخدم"],
  "Terms & data-loss notice": ["Términos y aviso sobre pérdida de datos", "Conditions et avis sur la perte de données", "Nutzungsbedingungen und Datenverlust-Hinweis", "Termos e aviso sobre perda de dados", "Termini e avviso sulla perdita di dati", "利用条件とデータ損失に関する注意", "条款与数据丢失提示", "शर्तें और डेटा हानि सूचना", "الشروط وإشعار فقدان البيانات"],
  "I have read and understand this notice": ["He leído y comprendo este aviso", "J’ai lu et compris cet avis", "Ich habe diesen Hinweis gelesen und verstanden", "Li e compreendi este aviso", "Ho letto e compreso questo avviso", "この通知を読み、内容を理解しました", "我已阅读并理解此提示", "मैंने यह सूचना पढ़ी और समझी है", "قرأت هذا الإشعار وفهمته"],
  "Accept and continue": ["Aceptar y continuar", "Accepter et continuer", "Akzeptieren und fortfahren", "Aceitar e continuar", "Accetta e continua", "同意して続行", "接受并继续", "स्वीकार करें और जारी रखें", "أوافق وأتابع"],
  "Done": ["Listo", "Terminé", "Fertig", "Concluído", "Fine", "完了", "完成", "हो गया", "تم"],
  "Checking installer acceptance…": ["Comprobando la aceptación del instalador…", "Vérification de l’acceptation par le programme d’installation…", "Installationsbestätigung wird geprüft…", "Verificando a aceitação do instalador…", "Verifica dell’accettazione dell’installazione…", "インストーラーの同意を確認しています…", "正在检查安装程序的接受记录…", "इंस्टॉलर की स्वीकृति जाँची जा रही है…", "جارٍ التحقق من موافقة برنامج التثبيت…"],
  "Review every selected file and path before proceeding. You are responsible for files you choose to delete; permanent deletion cannot be recovered.": [
    "Revisa cada archivo y ruta seleccionados antes de continuar. Eres responsable de los archivos que decidas eliminar; la eliminación permanente no se puede deshacer.",
    "Vérifiez chaque fichier et chemin sélectionnés avant de continuer. Vous êtes responsable des fichiers que vous choisissez de supprimer ; une suppression définitive est irréversible.",
    "Prüfen Sie vor dem Fortfahren jede ausgewählte Datei und jeden Pfad. Sie sind für die Dateien verantwortlich, die Sie löschen; eine endgültige Löschung kann nicht rückgängig gemacht werden.",
    "Revise cada arquivo e caminho selecionado antes de continuar. Você é responsável pelos arquivos que escolher excluir; a exclusão permanente não pode ser desfeita.",
    "Controlla ogni file e percorso selezionato prima di continuare. Sei responsabile dei file che scegli di eliminare; l’eliminazione permanente non può essere annullata.",
    "続行する前に、選択したファイルとパスをすべて確認してください。削除するファイルはご自身の責任で選択してください。完全削除は元に戻せません。",
    "继续前请检查所有选中的文件和路径。您需要对自己选择删除的文件负责；永久删除无法恢复。",
    "आगे बढ़ने से पहले चुनी गई हर फ़ाइल और पथ की जाँच करें। जिन फ़ाइलों को आप हटाने के लिए चुनते हैं, उनकी ज़िम्मेदारी आपकी है; स्थायी रूप से हटाई गई फ़ाइलें वापस नहीं पाई जा सकतीं।",
    "راجع كل ملف ومسار محدد قبل المتابعة. أنت مسؤول عن الملفات التي تختار حذفها؛ ولا يمكن استعادة الملفات المحذوفة نهائيًا.",
  ],
};

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (text: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function isAppLanguage(value: string | null): value is AppLanguage {
  return APP_LANGUAGES.some((language) => language.code === value);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<AppLanguage>(() => {
    const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isAppLanguage(savedLanguage) ? savedLanguage : "en";
  });

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (text) => {
      const translation = translations[text];
      if (!translation || language === "en") return text;
      return translation[translationColumns.indexOf(language as Exclude<AppLanguage, "en">)] ?? text;
    },
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
