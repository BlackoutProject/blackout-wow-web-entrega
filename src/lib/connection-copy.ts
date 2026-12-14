export const connectionCopy = {
  "es": {
    "badge": "GUÍA OFICIAL · CLIENTE 3.3.5a",
    "title": "Prepárate para Blackout.",
    "intro": "Elige la guía según tengas o no World of Warcraft instalado. En cada paso encontrarás los archivos que necesitas y dónde colocarlos.",
    "create": "CREAR CUENTA",
    "login": "YA TENGO CUENTA",
    "optionLabel": "Opción",
    "fileMapTag": "ARCHIVOS EN SU SITIO",
    "fileMapTitle": "Cada archivo, en su carpeta.",
    "fileMapIntro": "Descomprime los paquetes antes de copiar su contenido. Esta es la ubicación de los archivos dentro de tu instalación de WoW.",
    "gameFolder": "Carpeta principal del juego",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Ejecutable de Blackout", "text": "En la carpeta principal, al mismo nivel que Data e Interface. Utiliza este archivo para abrir el juego." },
      { "path": "Data", "title": "Archivos de parche", "text": "Copia aquí los archivos de parche que hayas extraído del paquete de Blackout." },
      { "path": "Interface / AddOns", "title": "AIO y Druid C Fix", "text": "Coloca aquí las carpetas descomprimidas de ambos addons. Los clientes de Blackout ya los incluyen." }
    ],
    "downloads": "Descargas e instalación",
    "downloadIntro": "Ambas opciones requieren los parches y WoW.exe de Blackout. Descarga cada archivo desde uno de sus enlaces disponibles y sigue las instrucciones de tu opción.",
    "paths": [
      {
        "id": "nuevo",
        "title": "No tengo World of Warcraft",
        "intro": "Descarga uno de nuestros clientes. Ambos ya incluyen el realmlist de Blackout y los dos addons: AIO y Druid C Fix.",
        "steps": [
          {
            "title": "Descarga el cliente",
            "text": "Elige enUS (inglés) o esES (español). Descarga el archivo y descomprímelo en una carpeta de tu equipo.",
            "download": "client"
          },
          {
            "title": "Añade los parches y WoW.exe",
            "text": "Descarga y descomprime el paquete de Blackout. Copia los archivos de parche en Data y coloca WoW.exe en la carpeta principal del juego, junto a Data e Interface.",
            "download": "patch"
          },
          {
            "title": "Entra a jugar",
            "text": "Cuando hayas instalado los parches y WoW.exe, abre el juego con el ejecutable de Blackout e inicia sesión. En la selección de personaje, comprueba que AIO y Druid C Fix estén activados. No necesitas descargarlos por separado ni cambiar el realmlist.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Ya tengo un cliente 3.3.5a",
        "intro": "Usa tu instalación de World of Warcraft 3.3.5a. Cierra el juego antes de añadir los archivos de Blackout.",
        "steps": [
          {
            "title": "Instala los parches y WoW.exe",
            "text": "Descarga y descomprime el paquete. Copia los archivos de parche en Data y coloca WoW.exe en la carpeta principal del juego, junto a Data e Interface.",
            "download": "patch"
          },
          {
            "title": "Instala los dos addons obligatorios",
            "text": "Descarga AIO y Druid C Fix. Descomprime ambos archivos y copia las carpetas de los addons en Interface/AddOns. Actívalos en la pantalla de selección de personaje.",
            "download": "addons"
          },
          {
            "title": "Configura el realmlist",
            "text": "Copia la línea del realmlist oficial que aparece al inicio de esta guía y pégala en realmlist.wtf, sustituyendo su contenido. Guarda el archivo y, una vez instalados los parches y los addons, inicia sesión con el WoW.exe de Blackout.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "patch": "Parches + WoW.exe",
    "otherSource": "Otro enlace de descarga",
    "clientEs": "CLIENTE esES · ESPAÑOL",
    "clientEn": "CLIENTE enUS · INGLÉS",
    "realmLink": "VER Y COPIAR REALMLIST",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Solo debes configurarlo si utilizas tu propio cliente. Nuestros clientes enUS y esES ya vienen preparados.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "No se pudo copiar. Selecciona y copia la dirección manualmente.",
    "updatesIntro": "Para seguir las novedades y actualizaciones de Blackout,",
    "updatesLink": "únete a nuestro Discord",
    "tips": "Al iniciar el juego",
    "tipText": "Inicia siempre el juego con el WoW.exe de Blackout. Si olvidaste tu contraseña, puedes recuperarla desde el portal.",
    "recover": "RECUPERAR CONTRASEÑA"
  },
  "en": {
    "badge": "OFFICIAL GUIDE · 3.3.5a CLIENT",
    "title": "Get ready for Blackout.",
    "intro": "Choose a guide based on whether you already have World of Warcraft installed. Each step shows you which files to download and where to put them.",
    "create": "CREATE ACCOUNT",
    "login": "I HAVE AN ACCOUNT",
    "optionLabel": "Option",
    "fileMapTag": "FILES IN PLACE",
    "fileMapTitle": "Every file in the right folder.",
    "fileMapIntro": "Extract each package before copying its contents. These are the file locations inside your WoW installation.",
    "gameFolder": "Main game folder",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Blackout executable", "text": "In the main folder, alongside Data and Interface. Use this file to launch the game." },
      { "path": "Data", "title": "Patch files", "text": "Copy the patch files extracted from the Blackout package here." },
      { "path": "Interface / AddOns", "title": "AIO and Druid C Fix", "text": "Place the extracted folders for both addons here. Blackout clients already include them." }
    ],
    "downloads": "Downloads and installation",
    "downloadIntro": "Both options require the Blackout patches and WoW.exe. Download each file using one of its available links and follow the instructions for your option.",
    "paths": [
      {
        "id": "nuevo",
        "title": "I don't have World of Warcraft",
        "intro": "Download one of our clients. Both already include the Blackout realmlist and both addons: AIO and Druid C Fix.",
        "steps": [
          {
            "title": "Download the client",
            "text": "Choose enUS (English) or esES (Spanish). Download the archive and extract it into a folder on your computer.",
            "download": "client"
          },
          {
            "title": "Add the patches and WoW.exe",
            "text": "Download and extract the Blackout package. Copy the patch files into Data and place WoW.exe in the main game folder, alongside Data and Interface.",
            "download": "patch"
          },
          {
            "title": "Enter the game",
            "text": "Once the patches and WoW.exe are installed, launch the game using the Blackout executable and sign in. On the character selection screen, make sure AIO and Druid C Fix are enabled. You don't need to download them separately or change the realmlist.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "I already have a 3.3.5a client",
        "intro": "Use your World of Warcraft 3.3.5a installation. Close the game before adding the Blackout files.",
        "steps": [
          {
            "title": "Install the patches and WoW.exe",
            "text": "Download and extract the package. Copy the patch files into Data and place WoW.exe in the main game folder, alongside Data and Interface.",
            "download": "patch"
          },
          {
            "title": "Install both required addons",
            "text": "Download AIO and Druid C Fix. Extract both archives and copy the addon folders into Interface/AddOns. Enable both on the character selection screen.",
            "download": "addons"
          },
          {
            "title": "Set your realmlist",
            "text": "Copy the official realmlist line at the top of this guide and paste it into realmlist.wtf, replacing its contents. Save the file. Once the patches and addons are installed, launch Blackout’s WoW.exe and sign in.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "patch": "Patches + WoW.exe",
    "otherSource": "Alternative download",
    "clientEs": "esES CLIENT · SPANISH",
    "clientEn": "enUS CLIENT · ENGLISH",
    "realmLink": "VIEW AND COPY REALMLIST",
    "realmTitle": "Official realmlist",
    "realmHelp": "Only configure this if you use your own client. Our enUS and esES clients are already set up.",
    "copy": "Copy realmlist",
    "copied": "Realmlist copied",
    "copyError": "Could not copy. Select and copy the address manually.",
    "updatesIntro": "For the latest Blackout news and updates,",
    "updatesLink": "join our Discord",
    "tips": "Launching the game",
    "tipText": "Always launch the game using Blackout's WoW.exe. If you forgot your password, you can recover it through the portal.",
    "recover": "RECOVER PASSWORD"
  },
  "pt": {
    "badge": "GUIA OFICIAL · CLIENTE 3.3.5a",
    "title": "Prepare-se para Blackout.",
    "intro": "Escolha o guia de acordo com sua instalação de World of Warcraft. Se ainda não instalou o jogo, comece pela primeira opção. Cada etapa mostra quais arquivos baixar e onde colocá-los.",
    "create": "CRIAR CONTA",
    "login": "JÁ TENHO CONTA",
    "optionLabel": "Opção",
    "fileMapTag": "ARQUIVOS NO LUGAR CERTO",
    "fileMapTitle": "Cada arquivo, na sua pasta.",
    "fileMapIntro": "Extraia os pacotes antes de copiar seu conteúdo. Estas são as localizações dos arquivos na sua instalação do WoW.",
    "gameFolder": "Pasta principal do jogo",
    "fileMapItems": [
      { "path": "WoW.exe", "title": "Executável do Blackout", "text": "Na pasta principal, ao lado de Data e Interface. Use este arquivo para abrir o jogo." },
      { "path": "Data", "title": "Arquivos de patch", "text": "Copie aqui os arquivos de patch extraídos do pacote do Blackout." },
      { "path": "Interface / AddOns", "title": "AIO e Druid C Fix", "text": "Coloque aqui as pastas extraídas dos dois addons. Os clientes do Blackout já os incluem." }
    ],
    "downloads": "Downloads e instalação",
    "downloadIntro": "As duas opções exigem os patches e o WoW.exe do Blackout. Baixe cada arquivo por um dos links disponíveis e siga as instruções da sua opção.",
    "paths": [
      {
        "id": "nuevo",
        "title": "Não tenho World of Warcraft",
        "intro": "Baixe um dos nossos clientes. Ambos já incluem o realmlist do Blackout e os dois addons: AIO e Druid C Fix.",
        "steps": [
          {
            "title": "Baixe o cliente",
            "text": "Escolha enUS (inglês) ou esES (espanhol). Baixe o arquivo e extraia o conteúdo para uma pasta no seu computador.",
            "download": "client"
          },
          {
            "title": "Adicione os patches e o WoW.exe",
            "text": "Baixe e descompacte o pacote do Blackout. Copie os arquivos de patch para Data e coloque WoW.exe na pasta principal do jogo, junto de Data e Interface.",
            "download": "patch"
          },
          {
            "title": "Entre no jogo",
            "text": "Depois de instalar os patches e o WoW.exe, abra o jogo pelo executável do Blackout e entre com sua conta. Na seleção de personagem, verifique se AIO e Druid C Fix estão ativados. Não é necessário baixá-los separadamente nem alterar o realmlist.",
            "download": "none"
          }
        ]
      },
      {
        "id": "existente",
        "title": "Já tenho um cliente 3.3.5a",
        "intro": "Use sua instalação de World of Warcraft 3.3.5a. Feche o jogo antes de adicionar os arquivos do Blackout.",
        "steps": [
          {
            "title": "Instale os patches e o WoW.exe",
            "text": "Baixe e descompacte o pacote. Copie os arquivos de patch para Data e coloque WoW.exe na pasta principal do jogo, junto de Data e Interface.",
            "download": "patch"
          },
          {
            "title": "Instale os dois addons obrigatórios",
            "text": "Baixe AIO e Druid C Fix. Descompacte os dois arquivos e copie as pastas dos addons para Interface/AddOns. Ative ambos na tela de seleção de personagem.",
            "download": "addons"
          },
          {
            "title": "Configure o realmlist",
            "text": "Copie a linha do realmlist oficial no início deste guia e cole em realmlist.wtf, substituindo o conteúdo do arquivo. Salve o arquivo. Depois de instalar os patches e os addons, abra o jogo pelo WoW.exe do Blackout e entre com sua conta.",
            "download": "realmlist"
          }
        ]
      }
    ],
    "patch": "Patches + WoW.exe",
    "otherSource": "Outro link de download",
    "clientEs": "CLIENTE esES · ESPANHOL",
    "clientEn": "CLIENTE enUS · INGLÊS",
    "realmLink": "VER E COPIAR REALMLIST",
    "realmTitle": "Realmlist oficial",
    "realmHelp": "Configure apenas se usar seu próprio cliente. Nossos clientes enUS e esES já vêm preparados.",
    "copy": "Copiar realmlist",
    "copied": "Realmlist copiado",
    "copyError": "Não foi possível copiar. Selecione e copie o endereço manualmente.",
    "updatesIntro": "Para acompanhar as novidades e atualizações do Blackout,",
    "updatesLink": "entre no nosso Discord",
    "tips": "Ao iniciar o jogo",
    "tipText": "Abra sempre o jogo pelo WoW.exe do Blackout. Se esqueceu sua senha, você pode recuperá-la pelo portal.",
    "recover": "RECUPERAR SENHA"
  }
};
