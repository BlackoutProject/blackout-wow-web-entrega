import {supportedLngs, type AppLanguage} from "@/i18n/settings";
import {connectionCopy} from "../connection-copy";
import {serverGuideCopy} from "../server-guide-copy";
import {supportCopy} from "../support-copy";
import {storeShowcaseCopy} from "../store-showcase-copy";
import {rulesCopy} from "../rules-copy";
import {rankingCopy} from "../rankings/copy";
import {DISCORD_INVITE_URL,realmlistCommand} from "../site-config";

export const subjects = {
  connect:["Cómo jugar","Start playing","Como jogar", "Начать играть", "Inizia a giocare", "Jetzt spielen", "Commencer à jouer"],
  fresh:["Necesito el juego","I need the game","Preciso do jogo", "Скачать игру", "Scarica gioco", "Spiel herunterladen", "Télécharger le jeu"],
  existing:["Ya tengo 3.3.5a","I have 3.3.5a","Já tenho o 3.3.5a", "У меня есть 3.3.5a", "Ho già la 3.3.5a", "Ich habe 3.3.5a", "J’ai la version 3.3.5a"],
  patch:["Parches y WoW.exe","Patches & WoW.exe","Patches e WoW.exe", "Patches & WoW.exe", "Patches & WoW.exe", "Patches & WoW.exe", "Correctifs et WoW.exe"],
  addons:["Addons","Addons","Addons", "Addons", "Addons", "Addons", "Addons"],
  realm:["Realmlist","Realmlist","Realmlist", "Realmlist", "Realmlist", "Realmlist", "Realmlist"],
  stuck:["No conecta","Can't connect","Não conecta", "Нет подключения", "Problemi di connessione", "Verbindungsprobleme", "Connexion au jeu impossible"],
  register:["Crear cuenta","Create account","Criar conta", "Регистрация", "Crea account", "Registrieren", "Créer un compte"],
  login:["No puedo entrar","Can't sign in","Não consigo entrar", "Не могу войти", "Non riesco ad accedere", "Anmeldung fehlgeschlagen", "Connexion au compte impossible"],
  recover:["Recuperar acceso","Reset password","Recuperar acesso", "Сбросить пароль", "Reimposta password", "Passwort zurücksetzen", "Réinitialiser le mot de passe"],
  account:["Mi cuenta","My account","Minha conta", "Мой аккаунт", "Il mio account", "Mein Konto", "Mon compte"],
  donate:["Donaciones","Donations","Doações", "Пожертвования", "Donazioni", "Spenden", "Dons"],
  vip:["VIP y VIP Plus","VIP & VIP Plus","VIP e VIP Plus", "VIP & VIP Plus", "VIP & VIP Plus", "VIP & VIP Plus", "VIP et VIP Plus"],
  showroom:["Probador 3D","3D showroom","Provador 3D", "Примерочная 3D", "Camerino 3D", "3D-Anprobe", "Cabine d’essayage 3D"],
  votes:["Cómo votar","How to vote","Como votar", "Как голосовать", "Come votare", "Abstimmen", "Comment voter"],
  coins:["Saldo y espera","Balance & timers","Saldo e espera", "Баланс и таймеры", "Saldo e tempi di attesa", "Guthaben und Wartezeiten", "Solde et délais"],
  armory:["Armería","Armory","Arsenal", "Оружейная", "Armeria", "Arsenal", "Armurerie"],
  ranking:["Clasificaciones","Rankings","Classificações", "Рейтинги", "Classifiche", "Ranglisten", "Classements"],
  playtime:["Horas jugadas","Time played","Tempo de jogo", "Время в игре", "Tempo di gioco", "Spielzeit", "Temps de jeu"],
  kills:["Bajas PvP","PvP kills","Abates PvP", "Убийства в PvP", "Uccisioni PvP", "PvP-Siege", "Victoires JcJ"],
  server:["El reino","The realm","O reino", "Сервер", "Il reame", "Der Realm", "Le royaume"],
  progress:["Equipo y tiers","Gear & tiers","Equipamentos e tiers", "Экипировка и тиры", "Equipaggiamento e tier", "Ausrüstungsstufen", "Équipement et paliers"],
  classes:["Clases","Classes","Classes", "Классы", "Classi", "Klassen", "Classes"],
  pve:["Raids y jefes","Raids & bosses","Raides e chefes", "Рейды и боссы", "Incursioni e boss", "Raids und Bosse", "Raids et boss"],
  pvp:["PvP","PvP","PvP", "PvP", "PvP", "PvP", "JcJ"],
  paragon:["Paragon","Paragon","Paragon", "Paragon", "Paragon", "Paragon", "Paragon"],
  pass:["Pase de batalla","Battle Pass","Passe de batalha", "Battle Pass", "Battle Pass", "Battle Pass", "Passe de combat"],
  transmog:["Transfiguración","Transmog","Transmog", "Трансмогрификация", "Trasmogrificazione", "Transmog", "Transmogrification"],
  rules:["Reglas","Rules","Regras", "Правила", "Regole", "Regeln", "Règles"],
  multibox:["Multiboxing","Multiboxing","Multiboxing", "Multiboxing", "Multiboxing", "Multiboxing", "Multiboxing"],
  loot:["Botín","Loot","Saque", "Добыча", "Bottino", "Beute", "Butin"],
  behavior:["Convivencia","Conduct","Convivência", "Поведение", "Comportamento", "Verhalten", "Comportement"],
  fairplay:["Juego limpio","Fair play","Jogo limpo", "Честная игра", "Gioco corretto", "Fairplay", "Fair-play"],
  trade:["Comercio","Trading","Comércio", "Торговля", "Commercio", "Handel", "Commerce"],
  privacy:["Privacidad","Privacy","Privacidade", "Личные данные", "Privacy", "Datenschutz", "Confidentialité"],
  ban:["Sanciones","Sanctions","Punições", "Санкции", "Sanzioni", "Sanktionen", "Sanctions"],
  discord:["Soporte","Support","Suporte", "Поддержи", "Sostieni", "Unterstütze", "Assistance"],
  greet:["Temas","Topics","Temas", "Темы", "Argomenti", "Themen", "Sujets"],
  thanks:["Gracias","Thank you","Obrigado", "Спасибо", "Grazie", "Danke", "Merci"],
  sensitive:["Seguridad","Security","Segurança", "Безопасность", "Sicurezza", "Sicherheit", "Sécurité"],
  unknown:["Ayuda","Help","Ajuda", "Помощь", "Aiuto", "Hilfe", "Aide"]
};
export type Topic = keyof typeof subjects;
export type Answer = {
  text:string;
  steps?:readonly string[];
  command?:string;
  links?:{label:string;href:string}[];
  next:Topic[];
};
export const initialTopics:Topic[]=["connect","donate","votes","account","server","rules"];
export const langIndex = (language:AppLanguage)=>supportedLngs.indexOf(language);

export function guide(language:AppLanguage):Record<Topic, Answer> {
  const idx=langIndex(language);
  const localize=(...values: [string,string,string,string,string,string,string])=>values[idx];
  const connection=connectionCopy[language], info=serverGuideCopy[language], support=supportCopy[language];
  const vip=storeShowcaseCopy[language], board=rankingCopy[language], rules=rulesCopy[language];
  const link=(href:string,label:string)=>({href,label});
  const route=(path:string,id:Topic)=>link(path,subjects[id][idx]);
  const discord=link(DISCORD_INVITE_URL,localize("Unirme a Discord","Join Discord","Entrar no Discord", "Войти в Discord", "Entra su Discord", "Discord beitreten", "Rejoindre Discord"));
  const downloads=link("/como-conectarme#descargas",localize("Abrir descargas","Open downloads","Abrir downloads", "Открыть загрузки", "Apri download", "Downloads öffnen", "Voir les téléchargements"));
  const register=route("/registro","register"), account=route("/cuenta","account");
  const recover=route("/recuperar","recover"),login=link("/login",localize("Entrar","Sign in","Entrar", "Войти", "Accedi", "Anmelden", "Se connecter"));
  const armory=route("/armeria","armory"), showroom=route("/cuenta/showroom","showroom");
  const ranks="/armeria/clasificaciones", rank=route(ranks,"ranking"), server=route("/servidor","server");
  const vote=route("/votar","votes"), policies=route("/terminos-y-condiciones","rules");
  const path=(n:number)=>connection.paths[n].steps.map(s=>s.text);
  const rule=(id:string):Answer=>{
    const section=rules.sections.find(s=>s.id===id)!;
    return {text:section.title,steps:section.rules,links:[policies],next:["rules","discord"]};
  };
  return {
    greet:{text:localize("¡Bienvenido al taller! ¿En qué te ayudo?",
      "Welcome to my workshop! How can I help?",
      "Boas-vindas à oficina! Como posso ajudar?", "Добро пожаловать в мастерскую! Чем помочь?", "Benvenuto in officina! Come posso aiutarti?", "Willkommen in meiner Werkstatt! Wie kann ich helfen?", "Bienvenue dans mon atelier ! Comment puis-je t’aider ?"),next:initialTopics},
    connect:{text:localize("¡Vamos a poner ese motor en marcha! Primero crea tu cuenta de Blackout si aún no la tienes. ¿Tienes WoW 3.3.5a instalado?",
      "Let’s get that engine running! Create a Blackout account first if you need one. Do you have WoW 3.3.5a installed?",
      "Vamos ligar o motor! Crie sua conta do Blackout se ainda não tiver uma. Já instalou o WoW 3.3.5a?", "Заведём мотор! Если у тебя ещё нет аккаунта Blackout, создай его. WoW 3.3.5a уже установлен?", "Accendiamo i motori! Se non hai un account Blackout, creane uno. Hai già installato WoW 3.3.5a?", "Starten wir den Motor! Erstelle zuerst ein Blackout-Konto, falls du noch keins hast. Ist WoW 3.3.5a schon installiert?", "Allez, on met la machine en route ! Commence par créer un compte Blackout si tu n’en as pas encore. As-tu déjà installé WoW 3.3.5a ?"),
      next:["fresh","existing","stuck"],links:[register,downloads]},
    fresh:{text:connection.paths[0].intro,steps:path(0),links:[downloads,register],next:["patch","addons","stuck"]},
    existing:{text:connection.paths[1].intro,steps:[path(1)[0],path(1)[1],
      localize("Pega la línea de abajo en realmlist.wtf, guarda el archivo y abre el WoW.exe de Blackout.",
        "Paste the line below into realmlist.wtf, save it and launch Blackout’s WoW.exe.",
        "Cole a linha abaixo em realmlist.wtf, salve e abra o WoW.exe do Blackout.", "Вставь строку ниже в realmlist.wtf, сохрани файл и запусти WoW.exe от Blackout.", "Incolla la riga in realmlist.wtf, salva e avvia WoW.exe di Blackout.", "Füge die folgende Zeile in realmlist.wtf ein, speichere sie und starte die WoW.exe von Blackout.", "Colle la ligne ci-dessous dans realmlist.wtf, enregistre le fichier et lance le WoW.exe de Blackout.")],
      command:realmlistCommand,links:[downloads],next:["realm","addons","stuck"]},
    patch:{text:path(1)[0],links:[downloads],next:["addons","realm","stuck"]},
    addons:{text:localize("Nuestros clientes ya incluyen los dos addons. Si usas tu propio cliente, sigue estos pasos.",
      "Our clients already include both addons. If you have your own client, follow these steps.",
      "Nossos clientes já incluem os dois addons. Se usa seu próprio cliente, siga estes passos.", "Наши клиенты уже содержат оба аддона. Для своего клиента следуй инструкции.", "I nostri client includono i due addon. Se usi il tuo client segui questi passaggi.", "Unsere Clients enthalten beide Add-ons. Für deinen eigenen Client folge diesen Schritten.", "Nos clients incluent déjà les deux addons. Si tu as ton propre client, suis ces étapes."),
      steps:[path(1)[1]],links:[downloads],next:["realm","stuck"]},
    realm:{text:connection.realmHelp+" "+localize("Con el juego cerrado, abre realmlist.wtf en la carpeta de idioma de Data, reemplaza su contenido por esta línea y guarda el archivo.",
      "Close the game. Open realmlist.wtf in the language folder under Data, replace its contents with this line and save.",
      "Feche o jogo. Abra realmlist.wtf na pasta do idioma dentro de Data, substitua o conteúdo por esta linha e salve.", "Закрой игру. В языковой папке внутри Data открой realmlist.wtf, замени содержимое этой строкой и сохрани файл.", "Chiudi il gioco. Apri realmlist.wtf nella cartella della lingua in Data, sostituisci il contenuto con questa riga e salva.", "Schließe das Spiel. Öffne realmlist.wtf im Sprachordner unter Data, ersetze den Inhalt durch diese Zeile und speichere die Datei.", "Ferme le jeu. Dans Data, ouvre le dossier de ta langue, puis realmlist.wtf. Remplace son contenu par cette ligne et enregistre le fichier."),
      command:realmlistCommand,links:[link("/como-conectarme#realmlist",connection.realmTitle)],next:["stuck","patch"]},
    stuck:{text:localize("Si el juego se queda en «Connecting», revisemos lo básico.",
      "If the game is stuck on “Connecting”, let’s check the basics.",
      "Se o jogo parar em “Connecting”, vamos conferir o básico.", "Если игра зависла на «Connecting», начнём с основных настроек.", "Se il gioco si blocca su «Connecting», controlliamo le impostazioni di base.", "Hängt das Spiel bei „Connecting“, prüfen wir die Grundeinstellungen.", "Si le jeu reste bloqué à la connexion, vérifions les points essentiels."),
      steps:[connection.tipText,connection.realmHelp,localize("Si persiste, indica en Discord el mensaje exacto, la hora y si también falla la web. Oculta tus datos privados.",
        "If it persists, tell Discord support the exact message, time and whether the website also fails. Hide private details.",
        "Se continuar, informe no Discord a mensagem exata, o horário e se o site também falha. Oculte os dados privados.", "Если ошибка повторяется, сообщи поддержке в Discord текст ошибки, время и работает ли сайт. Скрой личные данные.", "Se il problema persiste, comunica all’assistenza su Discord il messaggio esatto, l’ora e se anche il sito non funziona. Nascondi i dati privati.", "Bleibt das Problem bestehen, nenne dem Support auf Discord die genaue Meldung, die Uhrzeit und ob die Website auch betroffen ist. Blende private Daten aus.", "Si le problème persiste, indique à l’assistance sur Discord le message exact, l’heure et si le site est également inaccessible. Masque tes données privées.")],
      command:realmlistCommand,links:[discord],next:["realm","login","patch"]},
    register:{text:localize("Abre el registro, completa el formulario y usa tu nombre de usuario para iniciar sesión. No escribas tus datos en el chat.",
      "Open registration, complete the form and sign in with your username. Keep your details out of chat.",
      "Abra o cadastro, preencha o formulário e entre com seu nome de usuário. Não escreva seus dados no chat.", "Заполни форму регистрации и войди под своим логином. Не отправляй личные данные в чат.", "Apri la registrazione, completa il modulo e accedi con il tuo nome utente. Non inviare dati privati in chat.", "Fülle das Registrierungsformular aus und melde dich mit deinem Benutzernamen an. Teile keine privaten Daten im Chat.", "Remplis le formulaire d’inscription, puis connecte-toi avec ton identifiant. Ne communique pas tes données dans le chat."),links:[register,login],next:["connect","login"]},
    login:{text:localize("En la web usa tu nombre de usuario y la contraseña de la web. Revisa las mayúsculas. Si ya juegas y no puedes entrar, recupera el acceso con tu correo registrado. Si aparece un error del servidor, avisa en Discord.",
      "Use your username and website password. Check capitalization. If you already play but can’t sign in, reset access using your registered email. Report server errors in Discord.",
      "Use seu nome de usuário e a senha do site. Confira as maiúsculas. Se já joga e não consegue entrar, recupere o acesso com o e-mail cadastrado. Informe erros do servidor no Discord.", "Введи логин и пароль от сайта с учётом регистра. Если можешь войти только в игру, восстанови доступ через почту, указанную при регистрации. Об ошибках сервера сообщи в Discord.", "Usa il nome utente e la password del sito, rispettando le maiuscole. Se accedi solo al gioco, recupera l’accesso tramite l’email registrata. Segnala gli errori del server su Discord.", "Nutze deinen Benutzernamen und dein Website-Passwort. Achte auf Groß- und Kleinschreibung. Falls nur der Spielzugang funktioniert, setze dein Passwort per registrierter E-Mail zurück. Melde Serverfehler auf Discord.", "Utilise ton identifiant et le mot de passe du site. Vérifie les majuscules. Si tu joues déjà mais ne peux pas te connecter, utilise ton adresse e-mail d’inscription pour récupérer ton accès. Signale les erreurs du serveur sur Discord."),links:[login,recover],next:["stuck","discord"]},
    recover:{text:localize("Pide el enlace de recuperación con tu correo registrado y revisa también el correo no deseado. No compartas ese enlace con nadie.",
      "Request a reset link with your registered email and check your spam folder. Never share that link.",
      "Peça o link de recuperação com seu e-mail cadastrado e confira o spam. Não compartilhe o link com ninguém.", "Запроси ссылку для восстановления на почту, указанную при регистрации. Проверь папку спама. Никому не передавай ссылку.", "Richiedi un link di recupero all’email registrata e controlla la cartella spam. Non condividere mai il link.", "Fordere einen Link zum Zurücksetzen über deine registrierte E-Mail-Adresse an. Prüfe den Spamordner und gib den Link niemals weiter.", "Demande la réinitialisation avec ton adresse e-mail d’inscription et vérifie tes courriers indésirables. Ne partage jamais le message reçu."),links:[recover,discord],next:["login","connect"]},
    account:{text:localize("En Mi cuenta puedes consultar tus personajes, el estado de la cuenta, tu plan VIP y tus Vote Coins. Solo tú puedes ver tus datos al iniciar sesión.",
      "Sign in to My account to see your characters, account status, VIP plan and Vote Coins. Your details stay private.",
      "Entre em Minha conta para ver seus personagens, o estado da conta, o plano VIP e as Vote Coins. Seus dados são privados.", "В личном кабинете видны персонажи, состояние аккаунта, VIP и Vote Coins. Эти данные доступны только тебе.", "Nel tuo account puoi vedere personaggi, stato dell’account, piano VIP e Vote Coins. I dati sono privati.", "Unter „Mein Konto“ siehst du deine Charaktere, den Kontostatus, VIP und Vote Coins. Diese Daten sind privat.", "Connecte-toi à « Mon compte » pour voir tes personnages, l’état de ton compte, ton statut VIP et tes Vote Coins. Ces informations restent privées."),
      links:[account],next:["register","login","recover","ban","showroom"]},
    donate:{text:support.note,links:[discord],next:["vip","showroom"]},
    vip:{text:vip.vipIntro,steps:["VIP · "+vip.instanceText+" "+vip.vipItems+". "+vip.vipMenu+" · "+vip.vipBuff+".","VIP Plus · "+vip.plusIntro+" "+vip.mallText],
      links:[discord,account],next:["donate","showroom"]},
    showroom:{text:localize("Entra en Mi cuenta, elige un personaje del reino actual y abre el probador. Pulsa una ranura de tu equipo, compara las opciones Donor compatibles y pruébalas en 3D. Tu equipo real no cambia.",
      "Sign in, select a current-realm character and open the showroom. Pick a gear slot, compare compatible Donor options and try them in 3D. Your gear stays unchanged.",
      "Entre na sua conta, escolha um personagem do reino atual e abra o provador. Selecione um espaço, compare as opções Donor compatíveis e experimente em 3D. Seu equipamento real não muda.", "В личном кабинете выбери персонажа текущего сервера и открой примерочную. Нажми на ячейку, сравни вещи Donor и примерь их в 3D. В игре ничего не изменится.", "Accedi, scegli un personaggio del reame attuale e apri il camerino. Seleziona uno slot per confrontare e provare gli oggetti Donor in 3D senza modificare il gioco.", "Melde dich an, wähle einen Charakter des aktuellen Realms und öffne die Anprobe. Wähle einen Platz und vergleiche Donor-Gegenstände in 3D. Im Spiel bleibt alles unverändert.", "Connecte-toi, sélectionne un personnage du royaume actuel et ouvre la cabine d’essayage. Choisis un emplacement, compare les objets Donor compatibles et essaie-les en 3D. Ton équipement reste inchangé."),links:[showroom],next:["donate","armory"]},
    votes:{text:localize("Cada sitio tiene su propio tiempo de espera. El reloj comienza cuando se acredita la moneda.",
      "Each site has its own cooldown. The timer starts when the coin is credited.",
      "Cada site tem seu próprio intervalo. A contagem começa quando a moeda é creditada.",
      "У каждого сайта свой интервал. Отсчёт начинается после начисления монеты.",
      "Ogni sito ha il suo tempo di attesa. Il conto alla rovescia inizia quando ricevi la moneta.",
      "Jede Seite hat eine eigene Wartezeit. Der Countdown beginnt mit der Gutschrift der Münze.", "Chaque site a son propre délai. Le décompte commence dès que la pièce est créditée."),
      links:[vote,account],next:["coins","ranking"]},
    coins:{text:localize("Mira el saldo y el historial en Mi cuenta. Cada sitio tiene su propio reloj. Volver a abrirlo antes de que termine la espera no suma otra moneda. Si falta un punto, actualiza el saldo y comprueba el historial.",
      "Check your balance and history in My account. Each site has its own timer. Reopening it early won’t add a coin. If a coin is missing, refresh your balance and check the history.",
      "Veja o saldo e o histórico em Minha conta. Cada site tem seu próprio relógio. Reabrir antes do fim da espera não soma outra moeda. Se faltar uma, atualize o saldo e verifique o histórico.", "Баланс и история есть в личном кабинете. У каждого сайта свой таймер. Повторный клик до его окончания не даёт монету. Если монеты нет, обнови баланс и проверь историю.", "Trovi saldo e cronologia nel tuo account. Ogni sito ha un timer. Riaprirlo prima non dà monete. Se ne manca una, aggiorna il saldo e controlla la cronologia.", "Guthaben und Verlauf findest du unter „Mein Konto“. Jede Seite hat eine eigene Wartezeit. Früheres Öffnen bringt keine weitere Münze. Fehlt eine Münze, aktualisiere das Guthaben und prüfe den Verlauf.", "Consulte ton solde et ton historique dans « Mon compte ». Chaque site a son propre délai. Le rouvrir avant la fin du décompte ne donne pas de pièce supplémentaire. S’il te manque une pièce, actualise le solde et vérifie l’historique."),links:[account,vote],next:["discord"]},
    armory:{text:localize("Busca al personaje por su nombre en la Armería. Abre la ficha para consultar su equipo y su aspecto en 3D. Para probar otras piezas, usa el probador de tu cuenta.",
      "Search the Armory by character name. Open the profile for gear and the 3D model. Use your account’s showroom to try other pieces.",
      "Pesquise o nome do personagem no Arsenal. Abra o perfil para ver o equipamento e o modelo 3D. Use o provador da sua conta para testar outras peças.", "В Оружейной найди персонажа по имени. В профиле есть экипировка и модель 3D. В личном кабинете можно примерить другие вещи.", "Cerca il nome nell’Armeria per vedere equipaggiamento e modello 3D. Prova gli oggetti nel camerino del tuo account.", "Suche im Arsenal nach dem Charakternamen. Das Profil zeigt Ausrüstung und 3D-Modell. Andere Gegenstände kannst du in deinem Konto anprobieren.", "Cherche le nom du personnage dans l’armurerie. Ouvre son profil pour voir son équipement et son modèle 3D. Pour essayer d’autres pièces, utilise la cabine d’essayage de ton compte."),links:[armory],next:["showroom","ranking"]},
    ranking:{text:localize("En el Salón de la fama puedes comparar el top 10 de cada mes con el histórico. El mes cambia el día 1 a las 00:00 UTC.",
      "The Hall of Fame compares each month’s top 10 with all-time records. A new month starts on the 1st at 00:00 UTC.",
      "No Salão da Fama, compare o top 10 de cada mês com o histórico. O mês muda no dia 1º à 00:00 UTC.", "Зал славы показывает топ-10 за месяц и рекорды за всё время. Новый месяц начинается первого числа в 00:00 UTC.", "La Sala d’onore confronta la top 10 mensile con i record storici. Ogni mese inizia il giorno 1 alle 00:00 UTC.", "Die Ruhmeshalle vergleicht die monatlichen Top 10 mit den bisherigen Rekorden. Ein neuer Monat beginnt am 1. um 00:00 UTC.", "Le palmarès compare le top 10 du mois aux records historiques. Le classement mensuel repart à zéro le 1er à 00 h 00 UTC.")+" "+board.reset,
      links:[rank],next:["playtime","kills","votes"]},
    playtime:{text:board.hoursNote+" "+board.accountNote+" "+board.hourBounds,links:[route(ranks+"?category=playtime","ranking")],next:["ranking"]},
    kills:{text:board.honorDetail+" "+board.creaturesDetail,links:[route(ranks+"?category=pvp","ranking")],next:["ranking","fairplay"]},
    server:{text:localize("Blackout es un reino personalizado de nivel 255 para WoW 3.3.5a. ¿Qué quieres explorar?",
      "Blackout is a custom level 255 realm for WoW 3.3.5a. What would you like to explore?",
      "Blackout é um reino personalizado de nível 255 para WoW 3.3.5a. O que quer explorar?", "Blackout — авторский сервер WoW 3.3.5a с максимальным уровнем 255. Что тебя интересует?", "Blackout è un reame personalizzato di WoW 3.3.5a con livello massimo 255. Cosa vuoi scoprire?", "Blackout ist ein angepasster WoW-Realm für 3.3.5a mit Höchststufe 255. Was interessiert dich?", "Blackout est un royaume personnalisé de niveau 255 pour WoW 3.3.5a. Que souhaites-tu découvrir ?"),
      links:[server,armory],next:["progress","classes","pve","pvp","ranking","pass","transmog"]},
    progress:{text:info.progressionTitle,steps:info.progressionItems.map(x=>x.text),links:[server],next:["pve","paragon","pass"]},
    classes:{text:info.faq[0].answer,links:[server],next:["progress","transmog"]},
    pve:{text:info.pveIntro+" "+info.systems[1].text,links:[server],next:["paragon","progress"]},
    pvp:{text:info.pvpIntro+" "+board.honorDetail,links:[route(ranks+"?category=pvp","ranking")],next:["kills","fairplay"]},
    paragon:{text:info.systems[1].text,links:[server],next:["pve","pass"]},
    pass:{text:info.systems[2].text,links:[server],next:["progress"]},
    transmog:{text:info.systems[3].text+" "+info.systems[4].text,links:[armory],next:["showroom","classes"]},
    rules:{text:rules.scope,links:[policies],next:["multibox","loot","fairplay","trade","behavior","privacy"]},
    multibox:rule("multiboxing"), loot:rule("loot"), behavior:rule("respeto"), fairplay:rule("pvp-exploits"),
    trade:rule("cuentas-comercio"),privacy:rule("privacidad"),
    ban:{text:rules.sanctionsIntro,steps:rules.sanctions,links:[account,discord],next:["rules"]},
    discord:{text:localize("El equipo te atiende en el Discord oficial de Blackout. Describe el problema y los pasos que seguiste. No compartas contraseñas ni códigos.",
      "Reach the team on Blackout’s official Discord. Describe the issue and the steps you took. Never share passwords or codes.",
      "Fale com a equipe no Discord oficial do Blackout. Descreva o problema e os passos que seguiu. Nunca compartilhe senhas ou códigos.", "Напиши команде в официальном Discord Blackout. Опиши проблему и свои действия. Не отправляй пароли и коды.", "Contatta lo staff sul Discord ufficiale di Blackout. Descrivi il problema e i passaggi seguiti. Non inviare password o codici.", "Kontaktiere das Team im offiziellen Blackout-Discord. Beschreibe das Problem und deine Schritte. Gib keine Passwörter oder Codes weiter.", "Contacte l’équipe sur le Discord officiel de Blackout. Décris le problème et les étapes suivies. Ne communique jamais tes mots de passe ni tes codes."),links:[discord],next:["donate","login"]},
    thanks:{text:localize("¡A punto para la aventura! Si se suelta otro tornillo, aquí estoy.","All tuned up! If another bolt comes loose, I’m here.","Tudo pronto para a aventura! Se outro parafuso soltar, estou aqui.", "Если еще один болт выйдет наружу, я здесь.", "Se un altro bullone si allenta, sono qui.", "Wenn ein anderer Bolzen losgeht, bin ich hier.", "Tout est réglé ! Si un autre boulon se desserre, je suis là."),next:initialTopics},
    sensitive:{text:localize("Guarda esos datos en privado. Para recuperar tu cuenta usa el formulario oficial.",
      "Keep those details private. To recover your account, use the official form.",
      "Guarde esses dados em privado. Para recuperar a conta, use o formulário oficial.", "Не отправляй личные данные в чат. Для восстановления аккаунта используй официальную форму.", "Tieni privati questi dati. Usa il modulo ufficiale per recuperare l’account.", "Behalte diese Daten für dich. Nutze zur Kontowiederherstellung das offizielle Formular.", "Garde ces informations pour toi. Pour récupérer ton compte, utilise le formulaire officiel."),links:[recover],next:["login","discord"]},
    unknown:{text:localize("No tengo una respuesta segura para eso. Prueba con otro tema o pregunta al equipo en Discord.",
      "I don’t have a reliable answer for that. Try another topic or ask the team on Discord.",
      "Não tenho uma resposta segura para isso. Tente outro tema ou pergunte à equipe no Discord.", "Не могу ответить уверенно. Выбери другую тему или спроси команду в Discord.", "Non ho una risposta sicura. Prova un altro argomento o chiedi al team su Discord.", "Das kann ich nicht zuverlässig beantworten. Wähle ein anderes Thema oder frage das Team auf Discord.", "Je n’ai pas de réponse fiable à cette question. Essaie un autre sujet ou demande à l’équipe sur Discord."),links:[discord],next:initialTopics}
  };
}
