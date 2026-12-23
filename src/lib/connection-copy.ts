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
  }
};

export const connectionCopy = {
  "es": {
    "badge": "GUÍA OFICIAL · CLIENTE 3.3.5a",
    "title": "Conéctate a Blackout",
    "intro": "Para jugar necesitas una cuenta de Blackout y WoW 3.3.5a. Si ya tienes cuenta, usa tu nombre de usuario y contraseña del juego.",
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
        "intro": "Los clientes en español e inglés ya incluyen el realmlist de Blackout y los dos addons, AIO y Druid C Fix.",
        "steps": [
          {
            "title": "Descarga el cliente",
            "text": "Elige español (esES) o inglés (enUS). Descomprime el archivo en una carpeta nueva y deja el juego cerrado.",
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
        "intro": "Si usas un cliente de otro servidor, haz una copia de la carpeta del juego y trabaja sobre ella con el juego cerrado.",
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
    "badge": "OFFICIAL GUIDE · 3.3.5a CLIENT",
    "title": "Connect to Blackout",
    "intro": "You need a Blackout account and WoW 3.3.5a. If you already have an account, use your game username and password.",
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
            "text": "Choose Spanish (esES) or English (enUS). Extract the archive into a new folder and keep the game closed.",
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
    "badge": "GUIA OFICIAL · CLIENTE 3.3.5a",
    "title": "Conecte-se ao Blackout",
    "intro": "Para jogar, você precisa de uma conta do Blackout e do WoW 3.3.5a. Se já tem uma conta, use seu nome de usuário e sua senha do jogo.",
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
            "text": "Escolha espanhol (esES) ou inglês (enUS). Extraia o arquivo em uma pasta nova e mantenha o jogo fechado.",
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
  }
};
