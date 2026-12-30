const patchStep = {
  es: {
    title: "Parches + WoW.exe",
    text: "Elige una sola plataforma. Descomprime el paquete, copia los parches en Data y coloca WoW.exe junto a las carpetas Data e Interface.",
    download: "patch"
  },
  en: {
    title: "Patches + WoW.exe",
    text: "Choose one download site. Extract the archive, copy the patches into Data and place WoW.exe alongside the Data and Interface folders.",
    download: "patch"
  },
  pt: {
    title: "Patches + WoW.exe",
    text: "Escolha apenas uma plataforma. Descompacte o pacote, copie os patches para Data e coloque o WoW.exe ao lado das pastas Data e Interface.",
    download: "patch"
  },
  ru: {
    title: "Патчи + WoW.exe",
    text: "Выбери один сайт для загрузки. Распакуй архив, скопируй патчи в Data и помести WoW.exe рядом с папками Data и Interface.",
    download: "patch"
  },
  it: {
    title: "Patch + WoW.exe",
    text: "Scegli un solo sito per il download. Estrai l’archivio, copia le patch in Data e posiziona WoW.exe accanto alle cartelle Data e Interface.",
    download: "patch"
  },
  de: {
    title: "Patches + WoW.exe",
    text: "Wähle eine Downloadquelle. Entpacke das Archiv, kopiere die Patches in Data und lege WoW.exe neben den Ordnern Data und Interface ab.",
    download: "patch"
  },
  fr: {
    title: "Correctifs + WoW.exe",
    text: "Choisis un seul site de téléchargement. Décompresse l’archive, copie les correctifs dans Data et place WoW.exe à côté des dossiers Data et Interface.",
    download: "patch"
  }
};

export const connectionCopy = {
  "es": {
    "title": "Conéctate a Blackout",
    "intro": "Para jugar necesitas una cuenta de Blackout y WoW 3.3.5a. Puedes instalar el juego desde cero o usar el cliente que ya tienes.",
    "create": "CREAR CUENTA",
    "login": "YA TENGO CUENTA",
    "optionLabel": "Opción",
    "fileMapTag": "Instalación",
    "fileMapTitle": "¿Dónde va cada archivo?",
    "fileMapIntro": "Si el juego no reconoce un addon, comprueba que su carpeta contenga el archivo .toc directamente.",
    "gameFolder": "Carpeta principal del juego",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Ejecutable de Blackout", "text": "En la carpeta principal, al mismo nivel que Data e Interface. Utiliza este archivo para abrir el juego." },
      { "path": "Data", "title": "Archivos de parche", "text": "Copia aquí los archivos de parche que hayas extraído del paquete de Blackout." },
      { "path": "Interface/AddOns", "title": "Carpetas de los addons", "text": "Busca AIO_Client y DruidFix dentro de AddOns. Los clientes de Blackout ya incluyen ambas carpetas." },
      { "path": "Data/…/realmlist.wtf", "title": "Solo para tu propio cliente", "text": "En Data, entra en la carpeta de tu idioma, por ejemplo esES. Abre realmlist.wtf y guarda la línea de Blackout." }
    ],
    "downloads": "Descargas e instalación",
    "downloadIntro": "Elige una sola guía. Ambas opciones requieren los parches y WoW.exe de Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Instalar desde cero",
        "intro": "Ambos clientes incluyen el realmlist de Blackout y los addons AIO y Druid C Fix.",
        "steps": [
          {
            "title": "Descarga el cliente",
            "text": "Elige un solo enlace en tu idioma. Con el juego cerrado, descomprime el archivo en una carpeta nueva.",
            "download": "client"
          },
          patchStep.es,
          {
            "title": "Entra a jugar",
            "text": "Abre WoW.exe e inicia sesión. En la selección de personaje, abre el menú de addons y comprueba que AIO y Druid C Fix estén activos.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ya tengo WoW 3.3.5a",
        "intro": "Cierra el juego y haz una copia de la carpeta de WoW. Sigue estos pasos en la copia para conservar tu instalación original.",
        "steps": [
          patchStep.es,
          {
            "title": "Instala los dos addons obligatorios",
            "text": "Descarga ambos archivos y descomprímelos. Copia las carpetas AIO_Client y DruidFix en Interface/AddOns. Activa los dos addons al elegir personaje.",
            "download": "addons"
          },
          {
            "title": "Configura el realmlist",
            "text": "En Data, abre la carpeta de tu idioma (esES, enUS u otra). Sustituye el contenido de realmlist.wtf por la línea de abajo. Guarda, abre WoW.exe e inicia sesión.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Otro enlace de descarga",
    "clientEs": "Español",
    "clientEn": "Inglés",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Los clientes de Blackout ya están configurados. Usa esta línea si traes tu propio cliente.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "Copia la línea manualmente si tu navegador bloquea el portapapeles.",
    "updatesIntro": "Para seguir las novedades y actualizaciones de Blackout,",
    "updatesLink": "únete a nuestro Discord",
    "tips": "¿Problemas para entrar?",
    "tipText": "Abre el juego con WoW.exe de Blackout y usa tu nombre de usuario del juego. Si olvidaste la contraseña, puedes recuperarla por correo.",
    "recover": "Recuperar contraseña"
  },
  "en": {
    "title": "Connect to Blackout",
    "intro": "You need a Blackout account and WoW 3.3.5a. Choose the guide for a new installation or an existing client.",
    "create": "CREATE ACCOUNT",
    "login": "I HAVE AN ACCOUNT",
    "optionLabel": "Option",
    "fileMapTag": "Installation",
    "fileMapTitle": "Where does each file go?",
    "fileMapIntro": "If the game cannot find an addon, check that its .toc file is directly inside the addon folder.",
    "gameFolder": "Main game folder",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Blackout executable", "text": "In the main folder, alongside Data and Interface. Use this file to launch the game." },
      { "path": "Data", "title": "Patch files", "text": "Copy the patch files extracted from the Blackout package here." },
      { "path": "Interface/AddOns", "title": "Addon folders", "text": "Look for AIO_Client and DruidFix inside AddOns. Blackout clients already include both folders." },
      { "path": "Data/…/realmlist.wtf", "title": "Only for your own client", "text": "In Data, open your language folder, such as enUS. Open realmlist.wtf and save the Blackout realmlist line." }
    ],
    "downloads": "Downloads and installation",
    "downloadIntro": "Follow one guide. Both require the Blackout patches and WoW.exe.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Install from scratch",
        "intro": "The English and Spanish clients already include the Blackout realmlist and both addons, AIO and Druid C Fix.",
        "steps": [
          {
            "title": "Download the client",
            "text": "Choose one link for your language. Keep the game closed and extract the archive into a new folder.",
            "download": "client"
          },
          patchStep.en,
          {
            "title": "Start playing",
            "text": "Launch WoW.exe and sign in. On the character selection screen, open the AddOns menu and check that AIO and Druid C Fix are enabled.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "I have WoW 3.3.5a",
        "intro": "If you use a client from another server, make a copy of the game folder. Close the game and use the copy for these steps.",
        "steps": [
          patchStep.en,
          {
            "title": "Install both required addons",
            "text": "Download and extract both archives. Copy the AIO_Client and DruidFix folders into Interface/AddOns. Enable both addons at character selection.",
            "download": "addons"
          },
          {
            "title": "Set your realmlist",
            "text": "In Data, open your language folder (enUS, esES or another locale). Replace the contents of realmlist.wtf with the line below. Save, launch WoW.exe and sign in.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Alternative download",
    "clientEs": "Spanish",
    "clientEn": "English",
    "realmTitle": "Official realmlist",
    "realmHelp": "Blackout clients are already configured. Use this line if you bring your own client.",
    "copy": "Copy realmlist",
    "copied": "Realmlist copied",
    "copyError": "If your browser blocks clipboard access, copy the line manually.",
    "updatesIntro": "For the latest Blackout news and updates,",
    "updatesLink": "join our Discord",
    "tips": "Trouble signing in?",
    "tipText": "Launch the game with Blackout’s WoW.exe and sign in with your game username. If you forgot your password, you can reset it by email.",
    "recover": "Reset password"
  },
  "pt": {
    "title": "Conecte-se ao Blackout",
    "intro": "Você precisa de uma conta do Blackout e do WoW 3.3.5a. Escolha entre instalar o jogo do zero ou usar o cliente que já tem.",
    "create": "CRIAR CONTA",
    "login": "JÁ TENHO CONTA",
    "optionLabel": "Opção",
    "fileMapTag": "Instalação",
    "fileMapTitle": "Onde colocar cada arquivo?",
    "fileMapIntro": "Se o jogo não reconhecer um addon, veja se o arquivo .toc está diretamente na pasta do addon.",
    "gameFolder": "Pasta principal do jogo",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Executável do Blackout", "text": "Na pasta principal, ao lado de Data e Interface. Use este arquivo para abrir o jogo." },
      { "path": "Data", "title": "Arquivos de patch", "text": "Copie aqui os arquivos de patch extraídos do pacote do Blackout." },
      { "path": "Interface/AddOns", "title": "Pastas dos addons", "text": "Procure AIO_Client e DruidFix dentro de AddOns. Os clientes do Blackout já incluem as duas pastas." },
      { "path": "Data/…/realmlist.wtf", "title": "Apenas para seu próprio cliente", "text": "Em Data, entre na pasta do idioma, por exemplo enUS. Abra realmlist.wtf e salve a linha do Blackout." }
    ],
    "downloads": "Downloads e instalação",
    "downloadIntro": "Siga apenas um guia. Nos dois casos, você precisa dos patches e do WoW.exe do Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Instalar do zero",
        "intro": "Os clientes em espanhol e inglês já incluem o realmlist do Blackout e os dois addons, AIO e Druid C Fix.",
        "steps": [
          {
            "title": "Baixe o cliente",
            "text": "Escolha apenas um link para o idioma desejado. Com o jogo fechado, extraia o arquivo em uma nova pasta.",
            "download": "client"
          },
          patchStep.pt,
          {
            "title": "Entre no jogo",
            "text": "Abra o WoW.exe e entre com sua conta. Na seleção de personagem, abra o menu de addons e confira se AIO e Druid C Fix estão ativos.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Já tenho o WoW 3.3.5a",
        "intro": "Se você usa um cliente de outro servidor, faça uma cópia da pasta do jogo. Feche o jogo e siga os passos na cópia.",
        "steps": [
          patchStep.pt,
          {
            "title": "Instale os dois addons obrigatórios",
            "text": "Baixe e descompacte os dois arquivos. Copie as pastas AIO_Client e DruidFix para Interface/AddOns. Ative os dois addons na seleção de personagem.",
            "download": "addons"
          },
          {
            "title": "Configure o realmlist",
            "text": "Em Data, abra a pasta do seu idioma (enUS, esES ou outra). Substitua o conteúdo de realmlist.wtf pela linha abaixo. Salve, abra o WoW.exe e entre no jogo.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Outro link de download",
    "clientEs": "Espanhol",
    "clientEn": "Inglês",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Os clientes do Blackout já estão configurados. Use esta linha se você já tinha seu próprio cliente.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "Se o navegador bloquear a área de transferência, copie a linha manualmente.",
    "updatesIntro": "Para acompanhar as novidades e atualizações do Blackout,",
    "updatesLink": "entre no nosso Discord",
    "tips": "Problemas para entrar?",
    "tipText": "Abra o jogo pelo WoW.exe do Blackout e use seu nome de usuário do jogo. Se esqueceu a senha, você pode redefini-la por e-mail.",
    "recover": "Recuperar senha"
  },
  ru: {
    "title": "Подключение к Blackout",
    "intro": "Тебе понадобятся аккаунт Blackout и WoW 3.3.5a. Выбери инструкцию для новой установки или для уже установленного клиента.",
    "create": "СОЗДАТЬ АККАУНТ",
    "login": "У МЕНЯ ЕСТЬ АККАУНТ",
    "optionLabel": "Вариант",
    "fileMapTag": "Установка",
    "fileMapTitle": "Куда поместить файлы?",
    "fileMapIntro": "Если игра не видит аддон, проверь, что файл .toc лежит прямо в его папке.",
    "gameFolder": "Корневая папка игры",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Файл запуска Blackout", "text": "Помести в корневую папку рядом с Data и Interface. Запускай игру через этот файл." },
      { "path": "Data", "title": "Файлы патчей", "text": "Скопируй сюда распакованные патчи Blackout." },
      { "path": "Interface/AddOns", "title": "Папки аддонов", "text": "В AddOns должны быть папки AIO_Client и DruidFix. В клиентах Blackout они уже есть." },
      { "path": "Data/…/realmlist.wtf", "title": "Только для своего клиента", "text": "В Data открой папку языка клиента, например enUS. Открой realmlist.wtf и сохрани в нём строку подключения Blackout." }
    ],
    "downloads": "Загрузка и установка",
    "downloadIntro": "Выбери один из двух вариантов. Для обоих нужны патчи и WoW.exe от Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Установить с нуля",
        "intro": "В английском и испанском клиентах уже есть realmlist Blackout и оба аддона, AIO и Druid C Fix.",
        "steps": [
          {
            "title": "Скачать клиент",
            "text": "Выбери одну ссылку для нужного языка. Закрой игру и распакуй архив в новую папку.",
            "download": "client"
          },
          patchStep.ru,
          {
            "title": "Начать играть",
            "text": "Запусти WoW.exe и войди в игру. На экране выбора персонажа открой AddOns и проверь, что AIO и Druid C Fix включены.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "У меня уже есть WoW 3.3.5a",
        "intro": "Если клиент с другого сервера, закрой игру, скопируй папку игры и вноси изменения только в копию.",
        "steps": [
          patchStep.ru,
          {
            "title": "Установи оба обязательных аддона",
            "text": "Скачай и распакуй оба архива. Скопируй папки AIO_Client и DruidFix в Interface/AddOns. Включи оба аддона на экране выбора персонажа.",
            "download": "addons"
          },
          {
            "title": "Настрой realmlist",
            "text": "В Data открой папку языка клиента (enUS, esES или другую). Замени содержимое realmlist.wtf строкой ниже. Сохрани файл, запусти WoW.exe и войди в игру.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Другой источник загрузки",
    "clientEs": "Испанский",
    "clientEn": "Английский",
    "realmTitle": "Официальный realmlist",
    "realmHelp": "Клиенты Blackout уже настроены. Используй эту строку только со своим клиентом.",
    "copy": "Скопировать realmlist",
    "copied": "Строка скопирована",
    "copyError": "Если браузер блокирует доступ к буферу обмена, скопируй строку вручную.",
    "updatesIntro": "Следи за новостями Blackout и обновлениями в",
    "updatesLink": "нашем Discord",
    "tips": "Не получается войти?",
    "tipText": "Запускай игру через WoW.exe от Blackout и вводи игровой логин. Если забыл пароль, восстанови его по почте.",
    "recover": "Сбросить пароль"
  },
  it: {
    "title": "Connettiti a Blackout",
    "intro": "Ti servono un account Blackout e WoW 3.3.5a. Scegli se installare il gioco da zero o usare il client che hai già.",
    "create": "CREA ACCOUNT",
    "login": "HO GIÀ UN ACCOUNT",
    "optionLabel": "Opzione",
    "fileMapTag": "Installazione",
    "fileMapTitle": "Dove vanno i file?",
    "fileMapIntro": "Se il gioco non trova un addon, verifica che il file .toc sia direttamente nella sua cartella.",
    "gameFolder": "Cartella principale del gioco",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Eseguibile di Blackout", "text": "Nella cartella principale, accanto a Data e Interface. Avvia il gioco con questo file." },
      { "path": "Data", "title": "File delle patch", "text": "Copia qui le patch estratte dal pacchetto di Blackout." },
      { "path": "Interface/AddOns", "title": "Cartelle degli addon", "text": "Verifica che AddOns contenga AIO_Client e DruidFix. I client di Blackout includono già entrambe le cartelle." },
      { "path": "Data/…/realmlist.wtf", "title": "Solo per il tuo client", "text": "In Data apri la cartella della lingua, ad esempio enUS. Salva la riga di Blackout in realmlist.wtf." }
    ],
    "downloads": "Download e installazione",
    "downloadIntro": "Segui una sola guida. Entrambe richiedono le patch e WoW.exe di Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Installa da zero",
        "intro": "I client inglese e spagnolo includono già il realmlist di Blackout e gli addon AIO e Druid C Fix.",
        "steps": [
          {
            "title": "Scarica il client",
            "text": "Scegli un solo link per la lingua desiderata. Chiudi il gioco ed estrai l’archivio in una nuova cartella.",
            "download": "client"
          },
          patchStep.it,
          {
            "title": "Inizia a giocare",
            "text": "Avvia WoW.exe e accedi. Nella selezione del personaggio apri AddOns e verifica che AIO e Druid C Fix siano attivi.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ho già WoW 3.3.5a",
        "intro": "Se il client proviene da un altro server, chiudi il gioco e copia la cartella. Per i prossimi passaggi usa la copia.",
        "steps": [
          patchStep.it,
          {
            "title": "Installa i due addon richiesti",
            "text": "Scarica ed estrai entrambi gli archivi. Copia AIO_Client e DruidFix in Interface/AddOns. Attiva entrambi gli addon alla selezione del personaggio.",
            "download": "addons"
          },
          {
            "title": "Configura il realmlist",
            "text": "In Data apri la cartella della lingua (enUS, esES o un’altra). Sostituisci il contenuto di realmlist.wtf con la riga qui sotto. Salva, avvia WoW.exe e accedi.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Download alternativo",
    "clientEs": "Spagnolo",
    "clientEn": "Inglese",
    "realmTitle": "Realmlist ufficiale",
    "realmHelp": "I client di Blackout sono già configurati. Usa questa riga solo con il tuo client.",
    "copy": "Copia realmlist",
    "copied": "Realmlist copiato",
    "copyError": "Se il browser blocca gli appunti, copia la riga a mano.",
    "updatesIntro": "Per le novità di Blackout,",
    "updatesLink": "entra nel nostro Discord",
    "tips": "Problemi di accesso?",
    "tipText": "Avvia WoW.exe di Blackout e accedi con il nome utente di gioco. Se hai dimenticato la password, puoi reimpostarla via email.",
    "recover": "Reimposta password"
  },
  de: {
    "title": "Mit Blackout verbinden",
    "intro": "Du brauchst ein Blackout-Konto und WoW 3.3.5a. Wähle die Anleitung für eine Neuinstallation oder für deinen vorhandenen Client.",
    "create": "KONTO ERSTELLEN",
    "login": "ICH HABE EIN KONTO",
    "optionLabel": "Option",
    "fileMapTag": "Installation",
    "fileMapTitle": "Wohin gehören die Dateien?",
    "fileMapIntro": "Wenn das Spiel ein Add-on nicht erkennt, prüfe, ob die .toc-Datei direkt im Add-on-Ordner liegt.",
    "gameFolder": "Spielverzeichnis",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Startdatei von Blackout", "text": "Im Hauptverzeichnis neben Data und Interface. Starte das Spiel mit dieser Datei." },
      { "path": "Data", "title": "Patchdateien", "text": "Kopiere hier die entpackten Patches von Blackout hinein." },
      { "path": "Interface/AddOns", "title": "Add-on-Ordner", "text": "Im Ordner AddOns müssen AIO_Client und DruidFix liegen. Die Blackout-Clients enthalten bereits beide Ordner." },
      { "path": "Data/…/realmlist.wtf", "title": "Nur bei eigenem Client", "text": "Öffne in Data den Sprachordner, z. B. enUS. Speichere die Blackout-Zeile in realmlist.wtf." }
    ],
    "downloads": "Download und Installation",
    "downloadIntro": "Wähle eine Anleitung. Für beide brauchst du die Patches und WoW.exe von Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Neu installieren",
        "intro": "Der englische und der spanische Client enthalten bereits die Blackout-Realmlist sowie AIO und Druid C Fix.",
        "steps": [
          {
            "title": "Client herunterladen",
            "text": "Wähle einen Link für deine Sprache. Schließe das Spiel und entpacke das Archiv in einen neuen Ordner.",
            "download": "client"
          },
          patchStep.de,
          {
            "title": "Jetzt spielen",
            "text": "Starte WoW.exe und melde dich an. Öffne in der Charakterauswahl AddOns und prüfe, ob AIO und Druid C Fix aktiv sind.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ich habe WoW 3.3.5a",
        "intro": "Nutzt du einen Client von einem anderen Server, schließe das Spiel und kopiere den Spielordner. Verwende für die nächsten Schritte die Kopie.",
        "steps": [
          patchStep.de,
          {
            "title": "Beide erforderlichen Add-ons installieren",
            "text": "Lade beide Archive herunter und entpacke sie. Kopiere AIO_Client und DruidFix nach Interface/AddOns. Aktiviere beide Add-ons in der Charakterauswahl.",
            "download": "addons"
          },
          {
            "title": "Realmlist einrichten",
            "text": "Öffne in Data den Sprachordner (enUS, esES oder einen anderen). Ersetze den Inhalt von realmlist.wtf durch die folgende Zeile. Speichere die Datei, starte WoW.exe und melde dich an.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Alternativer Download",
    "clientEs": "Spanisch",
    "clientEn": "Englisch",
    "realmTitle": "Offizielle Realmlist",
    "realmHelp": "Blackout-Clients sind bereits eingerichtet. Nutze diese Zeile nur für deinen eigenen Client.",
    "copy": "Realmlist kopieren",
    "copied": "Realmlist kopiert",
    "copyError": "Falls dein Browser die Zwischenablage blockiert, kopiere die Zeile von Hand.",
    "updatesIntro": "Alle Neuigkeiten zu Blackout findest du auf",
    "updatesLink": "unserem Discord",
    "tips": "Probleme beim Anmelden?",
    "tipText": "Starte die WoW.exe von Blackout und melde dich mit deinem Spielnamen an. Ein vergessenes Passwort kannst du per E-Mail zurücksetzen.",
    "recover": "Passwort zurücksetzen"
  },
  fr: {
    "title": "Rejoindre Blackout",
    "intro": "Il te faut un compte Blackout et WoW 3.3.5a. Choisis le guide adapté à une nouvelle installation ou à ton client actuel.",
    "create": "CRÉER UN COMPTE",
    "login": "J’AI DÉJÀ UN COMPTE",
    "optionLabel": "Option",
    "fileMapTag": "Installation",
    "fileMapTitle": "Où placer les fichiers ?",
    "fileMapIntro": "Si le jeu ne détecte pas un addon, vérifie que son fichier .toc se trouve directement dans le dossier de l’addon.",
    "gameFolder": "Dossier principal du jeu",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Exécutable de Blackout", "text": "Place ce fichier dans le dossier principal, à côté de Data et d’Interface. Utilise-le pour lancer le jeu." },
      { "path": "Data", "title": "Fichiers de mise à jour", "text": "Copie ici les correctifs extraits de l’archive de Blackout." },
      { "path": "Interface/AddOns", "title": "Dossiers des addons", "text": "Vérifie que les dossiers AIO_Client et DruidFix se trouvent dans AddOns. Les clients Blackout les incluent déjà." },
      { "path": "Data/…/realmlist.wtf", "title": "Uniquement pour ton propre client", "text": "Dans Data, ouvre le dossier de ta langue, par exemple frFR. Ouvre realmlist.wtf, insère la ligne de Blackout et enregistre le fichier." }
    ],
    "downloads": "Téléchargements et installation",
    "downloadIntro": "Suis un seul guide. Dans les deux cas, tu auras besoin des correctifs et du fichier WoW.exe de Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Nouvelle installation",
        "intro": "Les clients anglais et espagnol incluent déjà la configuration realmlist de Blackout et les deux addons, AIO et Druid C Fix.",
        "steps": [
          {
            "title": "Télécharger le client",
            "text": "Choisis un lien pour la langue souhaitée. Ferme le jeu et décompresse l’archive dans un nouveau dossier.",
            "download": "client"
          },
          patchStep.fr,
          {
            "title": "Commencer à jouer",
            "text": "Lance WoW.exe et connecte-toi. Sur l’écran de sélection du personnage, ouvre le menu AddOns et vérifie que AIO et Druid C Fix sont activés.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "J’ai déjà WoW 3.3.5a",
        "intro": "Si ton client provient d’un autre serveur, fais une copie du dossier du jeu. Ferme le jeu et utilise cette copie pour la suite.",
        "steps": [
          patchStep.fr,
          {
            "title": "Installer les deux addons requis",
            "text": "Télécharge et décompresse les deux archives. Copie les dossiers AIO_Client et DruidFix dans Interface/AddOns. Active les deux addons sur l’écran de sélection du personnage.",
            "download": "addons"
          },
          {
            "title": "Configurer le fichier realmlist",
            "text": "Dans Data, ouvre le dossier de ta langue (frFR, enUS, esES, etc.). Remplace le contenu de realmlist.wtf par la ligne ci-dessous. Enregistre le fichier, lance WoW.exe et connecte-toi.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Autre lien de téléchargement",
    "clientEs": "Espagnol",
    "clientEn": "Anglais",
    "realmTitle": "Realmlist officiel",
    "realmHelp": "Les clients Blackout sont déjà configurés. Utilise cette ligne si tu as ton propre client.",
    "copy": "Copier la ligne",
    "copied": "Ligne copiée",
    "copyError": "Si ton navigateur bloque l’accès au presse-papiers, copie la ligne manuellement.",
    "updatesIntro": "Pour suivre l’actualité de Blackout,",
    "updatesLink": "rejoins notre Discord",
    "tips": "Des difficultés à te connecter ?",
    "tipText": "Lance le jeu avec le fichier WoW.exe de Blackout et utilise ton identifiant de jeu. Si tu as oublié ton mot de passe, tu peux le réinitialiser par e-mail.",
    "recover": "Réinitialiser le mot de passe"
  }
};
