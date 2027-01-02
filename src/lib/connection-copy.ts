const patchStep = {
  es: {
    title: "Parches + WoW.exe",
    text: "Descarga el paquete una sola vez desde Storage.to o Google Drive. Ambos enlaces ofrecen el mismo archivo con los parches y WoW.exe.",
    after: ["Con el juego cerrado, descomprime el paquete.","Copia los parches dentro de Data.","Coloca WoW.exe en la carpeta principal del juego, junto a Data e Interface."],
    download: "patch"
  },
  en: {
    title: "Patches + WoW.exe",
    text: "Download the package just once from either Storage.to or Google Drive. Both links give you the same file with the patches and WoW.exe.",
    after: ["Close the game and extract the package.","Copy the patches into Data.","Put WoW.exe in the main game folder alongside Data and Interface."],
    download: "patch"
  },
  pt: {
    title: "Patches + WoW.exe",
    text: "Baixe o pacote uma única vez pelo Storage.to ou pelo Google Drive. Os dois links oferecem o mesmo arquivo com os patches e o WoW.exe.",
    after: ["Com o jogo fechado, extraia o pacote.","Copie os patches para a pasta Data.","Coloque WoW.exe na pasta principal do jogo, ao lado de Data e Interface."],
    download: "patch"
  },
  ru: {
    title: "Патчи + WoW.exe",
    text: "Скачай архив один раз. Выбери Storage.to или Google Drive. По обеим ссылкам доступен один и тот же файл с патчами и WoW.exe.",
    after: ["Закрой игру и распакуй архив.","Скопируй патчи в папку Data.","Помести WoW.exe в основную папку игры рядом с папками Data и Interface."],
    download: "patch"
  },
  it: {
    title: "Patch + WoW.exe",
    text: "Scarica il pacchetto una sola volta da Storage.to o da Google Drive. Entrambi i link offrono lo stesso file con le patch e WoW.exe.",
    after: ["Con il gioco chiuso, estrai il pacchetto.","Copia le patch nella cartella Data.","Metti WoW.exe nella cartella principale del gioco, accanto a Data e Interface."],
    download: "patch"
  },
  de: {
    title: "Patches + WoW.exe",
    text: "Lade das Paket nur einmal herunter. Wähle dafür Storage.to oder Google Drive. Beide Links führen zur selben Datei mit den Patches und WoW.exe.",
    after: ["Schließe das Spiel und entpacke das Paket.","Kopiere die Patches in den Ordner Data.","Lege WoW.exe im Hauptordner des Spiels neben Data und Interface ab."],
    download: "patch"
  },
  fr: {
    title: "Correctifs + WoW.exe",
    text: "Télécharge l’archive une seule fois depuis Storage.to ou Google Drive. Les deux liens donnent accès au même fichier contenant les correctifs et WoW.exe.",
    after: ["Ferme le jeu et décompresse l’archive.","Copie les correctifs dans le dossier Data.","Place WoW.exe dans le dossier principal du jeu, à côté de Data et Interface."],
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
    "downloadIntro": "Elige una sola guía. En ambas necesitas los parches de Blackout.",
    "or": "o",
    "englishDownload": "Ambos enlaces descargan el mismo cliente en inglés. Elige solo uno.",
    "spanishDownload": "Ambos enlaces descargan el mismo cliente en español. Elige solo uno.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Cliente de Blackout",
        "intro": "Descarga solo el cliente y el paquete de parches con WoW.exe. El cliente ya trae AIO, Druid C Fix y el realmlist configurado.",
        "steps": [
          {
            "title": "Descarga un solo cliente",
            "text": "Elige el idioma del juego y descarga el cliente desde un solo sitio. Los dos enlaces ofrecen el mismo archivo.",
            "after": ["Descomprime el cliente en una carpeta nueva."],
            "download": "client"
          },
          patchStep.es,
          {
            "title": "Entra a jugar",
            "before": ["Abre WoW.exe de Blackout e inicia sesión con tu usuario de juego."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ya tengo WoW 3.3.5a",
        "intro": "Cierra el juego y usa una copia de tu carpeta de WoW. Para evitar conflictos, comprueba que no contenga parches ni archivos de otros servidores.",
        "steps": [
          patchStep.es,
          {
            "title": "Instala los dos addons obligatorios",
            "text": "Descarga AIO y Druid C Fix. Necesitas los dos.",
            "after": ["Descomprime ambos archivos.","Copia las carpetas AIO_Client y DruidFix en Interface/AddOns."],
            "download": "addons"
          },
          {
            "title": "Configura el realmlist",
            "before": ["En Data, abre la carpeta del idioma de tu juego (por ejemplo, enUS o esES).","Abre realmlist.wtf con un editor de texto.","Sustituye el contenido por la línea de abajo."],
            "after": ["Guarda el archivo y abre WoW.exe de Blackout.","Inicia sesión y activa ambos addons en la selección de personajes."],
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
    "realmHelp": "Cambia el realmlist solo si usas tu propia carpeta de WoW.",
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
    "downloadIntro": "Follow just one guide, depending on which game folder you want to use.",
    "or": "or",
    "englishDownload": "Both links download the same English client. Choose just one.",
    "spanishDownload": "Both links download the same Spanish client. Choose just one.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Use the Blackout client",
        "intro": "Download just the client and the patch package with WoW.exe. The Blackout client includes AIO, Druid C Fix and a preconfigured realmlist.",
        "steps": [
          {
            "title": "Download one client",
            "text": "Choose your game language and download the client from one site only. Both links provide the same file.",
            "after": ["Extract the client into a new folder."],
            "download": "client"
          },
          patchStep.en,
          {
            "title": "Start playing",
            "before": ["Launch Blackout’s WoW.exe and sign in with your game username."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Use my own WoW 3.3.5a",
        "intro": "Close the game and use a copy of your WoW folder. Check that it contains no patches or files from other servers to avoid conflicts.",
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
    "realmHelp": "Change the realmlist only if you’re using your own WoW folder.",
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
    "downloadIntro": "Siga apenas um guia, de acordo com a pasta do jogo que vai usar.",
    "or": "ou",
    "englishDownload": "Os dois links oferecem o mesmo cliente em inglês. Escolha apenas um.",
    "spanishDownload": "Os dois links oferecem o mesmo cliente em espanhol. Escolha apenas um.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Usar o cliente do Blackout",
        "intro": "Baixe apenas o cliente e o pacote de patches com WoW.exe. O cliente do Blackout já vem com AIO, Druid C Fix e o realmlist configurado.",
        "steps": [
          {
            "title": "Baixe apenas um cliente",
            "text": "Escolha o idioma do jogo e baixe o cliente de um só site. Os dois links oferecem o mesmo arquivo.",
            "after": ["Extraia o cliente em uma pasta nova."],
            "download": "client"
          },
          patchStep.pt,
          {
            "title": "Entre no jogo",
            "before": ["Abra o WoW.exe do Blackout e entre com seu nome de usuário do jogo."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Usar meu WoW 3.3.5a",
        "intro": "Feche o jogo e use uma cópia da sua pasta do WoW. Para evitar conflitos, confira se não há patches ou arquivos de outros servidores nessa cópia.",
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
    "realmHelp": "Altere o realmlist somente se usar sua própria pasta do WoW.",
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
    "downloadIntro": "Выбери одну инструкцию в зависимости от того, какой клиент будешь использовать.",
    "or": "или",
    "englishDownload": "По обеим ссылкам доступен один и тот же английский клиент. Выбери одну ссылку.",
    "spanishDownload": "По обеим ссылкам доступен один и тот же испанский клиент. Выбери одну ссылку.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Клиент Blackout",
        "intro": "Скачай клиент и архив с патчами и WoW.exe. В клиенте Blackout уже есть AIO и Druid C Fix, а realmlist настроен.",
        "steps": [
          {
            "title": "Скачай только один клиент",
            "text": "Выбери язык игры и скачай клиент с одного сайта. Обе ссылки ведут к одному и тому же файлу.",
            "after": ["Распакуй клиент в новую папку."],
            "download": "client"
          },
          patchStep.ru,
          {
            "title": "Начать играть",
            "before": ["Запусти WoW.exe от Blackout и войди в игру под своим игровым логином."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Мой клиент WoW 3.3.5a",
        "intro": "Закрой игру и работай с копией папки WoW. Чтобы избежать конфликтов, убедись, что в ней нет патчей и файлов других серверов.",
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
    "realmHelp": "Меняй realmlist только при использовании своего клиента WoW.",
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
    "downloadIntro": "Segui una sola guida in base alla cartella di gioco che vuoi usare.",
    "or": "o",
    "englishDownload": "Entrambi i link offrono lo stesso client in inglese. Scegline uno solo.",
    "spanishDownload": "Entrambi i link offrono lo stesso client in spagnolo. Scegline uno solo.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Usa il client di Blackout",
        "intro": "Scarica solo il client e il pacchetto di patch con WoW.exe. Il client di Blackout include già AIO, Druid C Fix e il realmlist configurato.",
        "steps": [
          {
            "title": "Scarica un solo client",
            "text": "Scegli la lingua del gioco e scarica il client da un solo sito. I due link offrono lo stesso file.",
            "after": ["Estrai il client in una nuova cartella."],
            "download": "client"
          },
          patchStep.it,
          {
            "title": "Inizia a giocare",
            "before": ["Avvia WoW.exe di Blackout e accedi con il tuo nome utente di gioco."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Usa il tuo WoW 3.3.5a",
        "intro": "Chiudi il gioco e usa una copia della tua cartella di WoW. Per evitare conflitti, verifica che non contenga patch o file di altri server.",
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
    "realmHelp": "Modifica il realmlist solo se usi la tua cartella di WoW.",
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
    "downloadIntro": "Folge nur der Anleitung für den Spielordner, den du verwenden möchtest.",
    "or": "oder",
    "englishDownload": "Beide Links bieten denselben englischen Client an. Wähle nur einen Link.",
    "spanishDownload": "Beide Links bieten denselben spanischen Client an. Wähle nur einen Link.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Blackout-Client nutzen",
        "intro": "Lade nur den Client und das Patchpaket mit WoW.exe herunter. Der Blackout-Client enthält bereits AIO, Druid C Fix und die fertig eingerichtete Realmlist.",
        "steps": [
          {
            "title": "Nur einen Client herunterladen",
            "text": "Wähle die Spielsprache und lade den Client von einer einzigen Seite herunter. Beide Links führen zur selben Datei.",
            "after": ["Entpacke den Client in einen neuen Ordner."],
            "download": "client"
          },
          patchStep.de,
          {
            "title": "Jetzt spielen",
            "before": ["Starte die WoW.exe von Blackout und melde dich mit deinem Spielbenutzernamen an."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Eigenes WoW 3.3.5a nutzen",
        "intro": "Schließe das Spiel und verwende eine Kopie deines WoW-Ordners. Prüfe, dass sie keine Patches oder Dateien anderer Server enthält, um Konflikte zu vermeiden.",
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
    "realmHelp": "Ändere die Realmlist nur, wenn du deinen eigenen WoW-Ordner verwendest.",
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
    "downloadIntro": "Suis un seul guide selon le dossier de jeu que tu souhaites utiliser.",
    "or": "ou",
    "englishDownload": "Les deux liens proposent le même client en anglais. Choisis-en un seul.",
    "spanishDownload": "Les deux liens proposent le même client en espagnol. Choisis-en un seul.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Utiliser le client Blackout",
        "intro": "Télécharge uniquement le client et l’archive contenant les correctifs et WoW.exe. Le client Blackout inclut déjà AIO et Druid C Fix, et le realmlist est configuré.",
        "steps": [
          {
            "title": "Télécharge un seul client",
            "text": "Choisis la langue du jeu et télécharge le client depuis un seul site. Les deux liens proposent le même fichier.",
            "after": ["Décompresse le client dans un nouveau dossier."],
            "download": "client"
          },
          patchStep.fr,
          {
            "title": "Commencer à jouer",
            "before": ["Lance le fichier WoW.exe de Blackout et connecte-toi avec ton identifiant de jeu."],
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Utiliser mon WoW 3.3.5a",
        "intro": "Ferme le jeu et utilise une copie de ton dossier WoW. Pour éviter les conflits, vérifie qu’elle ne contient ni correctifs ni fichiers d’autres serveurs.",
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
    "realmHelp": "Modifie le realmlist uniquement si tu utilises ton propre dossier WoW.",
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
