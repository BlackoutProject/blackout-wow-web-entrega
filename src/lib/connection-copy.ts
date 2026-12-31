const patchStep = {
  es: {
    title: "Parches + WoW.exe",
    text: "Elige un enlace. Ambos ofrecen el mismo paquete.",
    after: ["Con el juego cerrado, descomprime el paquete.","Copia los parches en Data.","Coloca WoW.exe en la carpeta principal, junto a Data e Interface."],
    download: "patch"
  },
  en: {
    title: "Patches + WoW.exe",
    text: "Choose one link. Both offer the same package.",
    after: ["Close the game and extract the package.","Copy the patches into Data.","Place WoW.exe in the main game folder alongside Data and Interface."],
    download: "patch"
  },
  pt: {
    title: "Patches + WoW.exe",
    text: "Escolha um link. Os dois oferecem o mesmo pacote.",
    after: ["Com o jogo fechado, descompacte o pacote.","Copie os patches para Data.","Coloque WoW.exe na pasta principal, ao lado de Data e Interface."],
    download: "patch"
  },
  ru: {
    title: "Патчи + WoW.exe",
    text: "Выбери одну ссылку. Обе ведут к одному и тому же архиву.",
    after: ["Закрой игру и распакуй архив.","Скопируй патчи в Data.","Помести WoW.exe в основную папку игры рядом с Data и Interface."],
    download: "patch"
  },
  it: {
    title: "Patch + WoW.exe",
    text: "Scegli un solo link. Il pacchetto è lo stesso.",
    after: ["Chiudi il gioco ed estrai il pacchetto.","Copia le patch in Data.","Metti WoW.exe nella cartella principale, accanto a Data e Interface."],
    download: "patch"
  },
  de: {
    title: "Patches + WoW.exe",
    text: "Wähle einen Link. Beide bieten dasselbe Paket an.",
    after: ["Schließe das Spiel und entpacke das Paket.","Kopiere die Patches in den Ordner Data.","Lege WoW.exe im Hauptordner neben Data und Interface ab."],
    download: "patch"
  },
  fr: {
    title: "Correctifs + WoW.exe",
    text: "Choisis un lien. Les deux proposent le même pack.",
    after: ["Ferme le jeu et décompresse le pack.","Copie les correctifs dans Data.","Place WoW.exe dans le dossier principal, à côté de Data et Interface."],
    download: "patch"
  }
};

export const connectionCopy = {
  "es": {
    "title": "Conéctate a Blackout",
    "intro": "Necesitas una cuenta de Blackout y WoW 3.3.5a para jugar.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Solo para tu propio cliente", "text": "En Data, abre la carpeta del idioma del juego (por ejemplo, enUS para inglés o esES para español de España). Abre realmlist.wtf y guarda la línea de Blackout." }
    ],
    "downloads": "Descargas e instalación",
    "downloadIntro": "Elige una opción. En ambas necesitas los parches de Blackout.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Instalar desde cero",
        "intro": "Descarga el cliente y los parches. El cliente ya incluye los dos addons y el realmlist de Blackout.",
        "steps": [
          {
            "title": "Descarga un solo cliente",
            "text": "Elige el idioma del juego y descarga desde un solo sitio.",
            "after": ["Descomprime el cliente en una carpeta nueva.","Busca la carpeta principal del juego, donde están Data e Interface."],
            "download": "client"
          },
          patchStep.es,
          {
            "title": "Entra a jugar",
            "before": ["Abre WoW.exe e inicia sesión con tu usuario de juego.","En la selección de personajes, abre el menú AddOns.","Comprueba que AIO y Druid C Fix estén activos."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ya tengo WoW 3.3.5a",
        "intro": "Usa tu cliente actual. Cierra el juego y trabaja en una copia de la carpeta de WoW.",
        "steps": [
          patchStep.es,
          {
            "title": "Instala los dos addons obligatorios",
            "text": "Descarga AIO y Druid C Fix. Necesitas ambos archivos.",
            "after": ["Descomprime ambos archivos.","Copia las carpetas AIO_Client y DruidFix en Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Configura el realmlist",
            "before": ["Abre la carpeta de tu idioma dentro de Data. Usa enUS para inglés o esES para español de España.","Abre realmlist.wtf con un editor de texto.","Sustituye el contenido por la línea de abajo."],
            "after": ["Guarda el archivo y abre WoW.exe.","Inicia sesión y activa ambos addons en la selección de personajes."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Otro enlace de descarga",
    "clientEs": "Español",
    "clientEn": "Inglés",
    "regionEn": "Estados Unidos",
    "regionEs": "España",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Solo necesitas esta línea si usas tu propio cliente.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "Copia la línea manualmente si tu navegador bloquea el portapapeles.",
    "updatesIntro": "Para seguir las novedades y actualizaciones de Blackout,",
    "updatesLink": "únete a nuestro Discord",
    "tips": "¿Problemas para entrar?",
    "tipText": "Abre WoW.exe de Blackout y usa tu nombre de usuario del juego.",
    "passwordTip": "Si olvidaste la contraseña, recupérala por correo.",
    "recover": "Recuperar contraseña"
  },
  "en": {
    "title": "Connect to Blackout",
    "intro": "You need a Blackout account and WoW 3.3.5a to play.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Only for your own client", "text": "In Data, open your language folder, such as enUS for English or esES for Spanish. Open realmlist.wtf and save the Blackout realmlist line." }
    ],
    "downloads": "Downloads and installation",
    "downloadIntro": "Follow one guide, depending on whether you already have the game.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Install from scratch",
        "intro": "Download the client and the patches. The client includes both addons and the Blackout realmlist.",
        "steps": [
          {
            "title": "Download one client",
            "text": "Choose a language and use just one link in that column.",
            "after": ["Extract the client into a new folder.","Find the main game folder. It contains Data and Interface."],
            "download": "client"
          },
          patchStep.en,
          {
            "title": "Start playing",
            "before": ["Open WoW.exe and sign in with your game username.","On the character selection screen, open AddOns.","Make sure AIO and Druid C Fix are enabled."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "I have WoW 3.3.5a",
        "intro": "Keep your current client. Close the game and work on a copy of your WoW folder.",
        "steps": [
          patchStep.en,
          {
            "title": "Install both required addons",
            "text": "Download both files, AIO and Druid C Fix.",
            "after": ["Extract both archives.","Copy the AIO_Client and DruidFix folders into Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Set your realmlist",
            "before": ["In Data, open your language folder. Use enUS for US English or esES for Spanish from Spain.","Open realmlist.wtf in a text editor.","Replace its contents with the line below."],
            "after": ["Save the file and launch WoW.exe.","Sign in and enable both addons on the character selection screen."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Alternative download",
    "clientEs": "Spanish",
    "clientEn": "English",
    "regionEn": "United States",
    "regionEs": "Spain",
    "realmTitle": "Official realmlist",
    "realmHelp": "Use this line only if you already had WoW installed.",
    "copy": "Copy realmlist",
    "copied": "Realmlist copied",
    "copyError": "If your browser blocks clipboard access, copy the line manually.",
    "updatesIntro": "For the latest Blackout news and updates,",
    "updatesLink": "join our Discord",
    "tips": "Trouble signing in?",
    "tipText": "Launch Blackout’s WoW.exe and sign in with your game username.",
    "passwordTip": "If you forgot your password, you can reset it by email.",
    "recover": "Reset password"
  },
  "pt": {
    "title": "Conecte-se ao Blackout",
    "intro": "Para jogar, você precisa de uma conta do Blackout e do WoW 3.3.5a.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Apenas para seu próprio cliente", "text": "Em Data, entre na pasta do idioma, por exemplo, enUS para inglês dos EUA ou esES para espanhol da Espanha. Abra realmlist.wtf e salve a linha do Blackout." }
    ],
    "downloads": "Downloads e instalação",
    "downloadIntro": "Escolha um dos dois guias de acordo com a sua instalação.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Instalar do zero",
        "intro": "Baixe o cliente e os patches. O cliente já inclui os dois addons e o realmlist do Blackout.",
        "steps": [
          {
            "title": "Baixe apenas um cliente",
            "text": "Escolha o idioma e use apenas um link da coluna correspondente.",
            "after": ["Descompacte o cliente em uma pasta nova.","Localize a pasta principal do jogo. Ela contém as pastas Data e Interface."],
            "download": "client"
          },
          patchStep.pt,
          {
            "title": "Entre no jogo",
            "before": ["Abra WoW.exe e entre com seu nome de usuário do jogo.","Na seleção de personagens, abra o menu AddOns.","Confira se AIO e Druid C Fix estão ativos."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Já tenho o WoW 3.3.5a",
        "intro": "Use seu cliente atual. Feche o jogo e siga os passos em uma cópia da pasta do WoW.",
        "steps": [
          patchStep.pt,
          {
            "title": "Instale os dois addons obrigatórios",
            "text": "Baixe os dois arquivos, AIO e Druid C Fix.",
            "after": ["Descompacte os dois arquivos.","Copie as pastas AIO_Client e DruidFix para Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Configure o realmlist",
            "before": ["Em Data, abra a pasta do idioma do jogo. Use enUS para inglês dos EUA ou esES para espanhol da Espanha.","Abra realmlist.wtf em um editor de texto.","Substitua o conteúdo pela linha abaixo."],
            "after": ["Salve o arquivo e abra WoW.exe.","Entre no jogo e ative os dois addons na seleção de personagens."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Outro link de download",
    "clientEs": "Espanhol",
    "clientEn": "Inglês",
    "regionEn": "Estados Unidos",
    "regionEs": "Espanha",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Use esta linha apenas se o WoW já estava instalado.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "Se o navegador bloquear a área de transferência, copie a linha manualmente.",
    "updatesIntro": "Para acompanhar as novidades e atualizações do Blackout,",
    "updatesLink": "entre no nosso Discord",
    "tips": "Problemas para entrar?",
    "tipText": "Abra o WoW.exe do Blackout e entre com seu nome de usuário do jogo.",
    "passwordTip": "Se esqueceu a senha, você pode redefini-la por e-mail.",
    "recover": "Recuperar senha"
  },
  ru: {
    "title": "Подключение к Blackout",
    "intro": "Для игры нужны аккаунт Blackout и WoW 3.3.5a.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Только для своего клиента", "text": "В Data открой папку языка клиента, например ruRU для русского, enUS для английского или esES для испанского. Открой realmlist.wtf и сохрани в нём строку подключения Blackout." }
    ],
    "downloads": "Загрузка и установка",
    "downloadIntro": "Выбери одну инструкцию в зависимости от того, установлен ли у тебя WoW.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Установить с нуля",
        "intro": "Скачай клиент и патчи. Оба аддона и realmlist Blackout уже входят в клиент.",
        "steps": [
          {
            "title": "Скачай только один клиент",
            "text": "Выбери язык и нажми только одну ссылку в этом столбце.",
            "after": ["Распакуй клиент в новую папку.","Найди основную папку игры. В ней находятся Data и Interface."],
            "download": "client"
          },
          patchStep.ru,
          {
            "title": "Начать играть",
            "before": ["Запусти WoW.exe и войди под своим игровым логином.","На экране выбора персонажа открой меню модификаций.","Убедись, что AIO и Druid C Fix включены."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "У меня уже есть WoW 3.3.5a",
        "intro": "Используй свой клиент. Закрой игру и выполняй следующие шаги в копии папки WoW.",
        "steps": [
          patchStep.ru,
          {
            "title": "Установи оба обязательных аддона",
            "text": "Скачай оба файла, AIO и Druid C Fix.",
            "after": ["Распакуй оба архива.","Скопируй папки AIO_Client и DruidFix в Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Настрой realmlist",
            "before": ["В Data открой папку языка игры. Для русского это ruRU, для английского — enUS, для испанского — esES.","Открой realmlist.wtf в текстовом редакторе.","Замени содержимое файла строкой ниже."],
            "after": ["Сохрани файл и запусти WoW.exe.","Войди в игру и включи оба аддона на экране выбора персонажа."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Другой источник загрузки",
    "clientEs": "Испанский",
    "clientEn": "Английский",
    "regionEn": "США",
    "regionEs": "Испания",
    "realmTitle": "Официальный realmlist",
    "realmHelp": "Эта строка нужна только для ранее установленного клиента WoW.",
    "copy": "Скопировать realmlist",
    "copied": "Строка скопирована",
    "copyError": "Если браузер блокирует доступ к буферу обмена, скопируй строку вручную.",
    "updatesIntro": "Следи за новостями Blackout и обновлениями в",
    "updatesLink": "нашем Discord",
    "tips": "Не получается войти?",
    "tipText": "Запусти WoW.exe от Blackout и введи игровой логин.",
    "passwordTip": "Забытый пароль можно восстановить по электронной почте.",
    "recover": "Сбросить пароль"
  },
  it: {
    "title": "Connettiti a Blackout",
    "intro": "Per giocare ti servono un account Blackout e WoW 3.3.5a.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Solo per il tuo client", "text": "In Data apri la cartella della lingua, ad esempio enUS per l’inglese americano o esES per lo spagnolo di Spagna. Salva la riga di Blackout in realmlist.wtf." }
    ],
    "downloads": "Download e installazione",
    "downloadIntro": "Segui una sola guida in base alla tua installazione.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Installa da zero",
        "intro": "Scarica il client e le patch. Il client include entrambi gli addon e il realmlist di Blackout.",
        "steps": [
          {
            "title": "Scarica un solo client",
            "text": "Scegli la lingua e usa un solo link della colonna corrispondente.",
            "after": ["Estrai il client in una nuova cartella.","Individua la cartella principale del gioco. Contiene Data e Interface."],
            "download": "client"
          },
          patchStep.it,
          {
            "title": "Inizia a giocare",
            "before": ["Apri WoW.exe e accedi con il tuo nome utente di gioco.","Nella schermata di selezione del personaggio, apri il menu AddOns.","Verifica che AIO e Druid C Fix siano attivi."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ho già WoW 3.3.5a",
        "intro": "Usa il client che hai già. Chiudi il gioco e lavora su una copia della cartella di WoW.",
        "steps": [
          patchStep.it,
          {
            "title": "Installa i due addon richiesti",
            "text": "Scarica entrambi i file, AIO e Druid C Fix.",
            "after": ["Estrai entrambi gli archivi.","Copia le cartelle AIO_Client e DruidFix in Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Configura il realmlist",
            "before": ["In Data apri la cartella della lingua del gioco. Usa enUS per l’inglese americano o esES per lo spagnolo di Spagna.","Apri realmlist.wtf con un editor di testo.","Sostituisci il contenuto con la riga qui sotto."],
            "after": ["Salva il file e avvia WoW.exe.","Accedi e attiva entrambi gli addon nella schermata di selezione del personaggio."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Download alternativo",
    "clientEs": "Spagnolo",
    "clientEn": "Inglese",
    "regionEn": "Stati Uniti",
    "regionEs": "Spagna",
    "realmTitle": "Realmlist ufficiale",
    "realmHelp": "Usa questa riga solo se avevi già installato WoW.",
    "copy": "Copia realmlist",
    "copied": "Realmlist copiato",
    "copyError": "Se il browser blocca gli appunti, copia la riga a mano.",
    "updatesIntro": "Per le novità di Blackout,",
    "updatesLink": "entra nel nostro Discord",
    "tips": "Problemi di accesso?",
    "tipText": "Apri il file WoW.exe di Blackout e accedi con il tuo nome utente di gioco.",
    "passwordTip": "Se hai dimenticato la password, puoi reimpostarla via email.",
    "recover": "Reimposta password"
  },
  de: {
    "title": "Mit Blackout verbinden",
    "intro": "Zum Spielen brauchst du ein Blackout-Konto und WoW 3.3.5a.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Nur bei eigenem Client", "text": "Öffne in Data den Sprachordner, z. B. deDE für Deutsch, enUS für Englisch oder esES für Spanisch. Speichere die Blackout-Zeile in realmlist.wtf." }
    ],
    "downloads": "Download und Installation",
    "downloadIntro": "Wähle die Anleitung für deine Installation.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Neu installieren",
        "intro": "Lade den Client und die Patches herunter. Der Client enthält beide Add-ons und die Realmlist von Blackout.",
        "steps": [
          {
            "title": "Nur einen Client herunterladen",
            "text": "Wähle deine Sprache und nutze nur einen Link aus dieser Spalte.",
            "after": ["Entpacke den Client in einen neuen Ordner.","Suche den Hauptordner des Spiels. Er enthält die Ordner Data und Interface."],
            "download": "client"
          },
          patchStep.de,
          {
            "title": "Jetzt spielen",
            "before": ["Starte WoW.exe und melde dich mit deinem Spielkonto an.","Öffne in der Charakterauswahl das Menü AddOns.","Prüfe, ob AIO und Druid C Fix aktiviert sind."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ich habe WoW 3.3.5a",
        "intro": "Nutze deinen bisherigen Client. Schließe das Spiel und arbeite mit einer Kopie des WoW-Ordners.",
        "steps": [
          patchStep.de,
          {
            "title": "Beide erforderlichen Add-ons installieren",
            "text": "Lade AIO und Druid C Fix herunter. Du brauchst beide Dateien.",
            "after": ["Entpacke beide Archive.","Kopiere die Ordner AIO_Client und DruidFix nach Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Realmlist einrichten",
            "before": ["Öffne in Data den Sprachordner. Für Deutsch ist das deDE, für Englisch enUS und für Spanisch esES.","Öffne realmlist.wtf mit einem Texteditor.","Ersetze den Inhalt durch die folgende Zeile."],
            "after": ["Speichere die Datei und starte WoW.exe.","Melde dich an und aktiviere beide Add-ons in der Charakterauswahl."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Alternativer Download",
    "clientEs": "Spanisch",
    "clientEn": "Englisch",
    "regionEn": "USA",
    "regionEs": "Spanien",
    "realmTitle": "Offizielle Realmlist",
    "realmHelp": "Diese Zeile brauchst du nur, wenn du WoW schon installiert hattest.",
    "copy": "Realmlist kopieren",
    "copied": "Realmlist kopiert",
    "copyError": "Falls dein Browser die Zwischenablage blockiert, kopiere die Zeile von Hand.",
    "updatesIntro": "Alle Neuigkeiten zu Blackout findest du auf",
    "updatesLink": "unserem Discord",
    "tips": "Probleme beim Anmelden?",
    "tipText": "Starte die WoW.exe von Blackout und gib deinen Benutzernamen für das Spiel ein.",
    "passwordTip": "Du kannst ein vergessenes Passwort per E-Mail zurücksetzen.",
    "recover": "Passwort zurücksetzen"
  },
  fr: {
    "title": "Rejoindre Blackout",
    "intro": "Pour jouer, il te faut un compte Blackout et WoW 3.3.5a.",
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
      { "path": "Data/…/realmlist.wtf", "title": "Uniquement pour ton propre client", "text": "Dans Data, ouvre le dossier de ta langue, par exemple frFR pour le français, enUS pour l’anglais ou esES pour l’espagnol. Ouvre realmlist.wtf, insère la ligne de Blackout et enregistre le fichier." }
    ],
    "downloads": "Téléchargements et installation",
    "downloadIntro": "Choisis un seul guide selon ton installation.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Nouvelle installation",
        "intro": "Télécharge le client et les correctifs. Le client contient déjà les deux addons et le realmlist de Blackout.",
        "steps": [
          {
            "title": "Télécharge un seul client",
            "text": "Choisis la langue du jeu et utilise un seul lien dans cette colonne.",
            "after": ["Décompresse le client dans un nouveau dossier.","Repère le dossier principal du jeu. Il contient Data et Interface."],
            "download": "client"
          },
          patchStep.fr,
          {
            "title": "Commencer à jouer",
            "before": ["Lance WoW.exe et connecte-toi avec ton identifiant de jeu.","À l’écran de sélection du personnage, ouvre le menu des addons.","Vérifie que AIO et Druid C Fix sont activés."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "J’ai déjà WoW 3.3.5a",
        "intro": "Utilise ton client actuel. Ferme le jeu et travaille sur une copie du dossier de WoW.",
        "steps": [
          patchStep.fr,
          {
            "title": "Installer les deux addons requis",
            "text": "Télécharge les deux fichiers, AIO et Druid C Fix.",
            "after": ["Décompresse les deux archives.","Copie les dossiers AIO_Client et DruidFix dans Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Configurer le fichier realmlist",
            "before": ["Dans Data, ouvre le dossier de la langue du jeu. Utilise frFR pour le français, enUS pour l’anglais ou esES pour l’espagnol.","Ouvre realmlist.wtf avec un éditeur de texte.","Remplace le contenu par la ligne ci-dessous."],
            "after": ["Enregistre le fichier et lance WoW.exe.","Connecte-toi et active les deux addons à l’écran de sélection du personnage."],
            "download": "realmlist"
          }
        ]
      }
    ],
    "otherSource": "Autre lien de téléchargement",
    "clientEs": "Espagnol",
    "clientEn": "Anglais",
    "regionEn": "États-Unis",
    "regionEs": "Espagne",
    "realmTitle": "Realmlist officiel",
    "realmHelp": "Cette ligne sert uniquement si tu avais déjà installé WoW.",
    "copy": "Copier la ligne",
    "copied": "Ligne copiée",
    "copyError": "Si ton navigateur bloque l’accès au presse-papiers, copie la ligne manuellement.",
    "updatesIntro": "Pour suivre l’actualité de Blackout,",
    "updatesLink": "rejoins notre Discord",
    "tips": "Des difficultés à te connecter ?",
    "tipText": "Lance le fichier WoW.exe de Blackout et utilise ton identifiant de jeu.",
    "passwordTip": "Si tu as oublié ton mot de passe, tu peux le réinitialiser par e-mail.",
    "recover": "Réinitialiser le mot de passe"
  }
};
