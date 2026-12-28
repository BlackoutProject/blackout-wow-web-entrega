import { supportedLngs, type AppLanguage } from "@/i18n/settings";

// es, en, pt-BR, ru, it, de
const strings = {
  skill: ["Maximizar habilidades","Max out skills","Maximizar habilidades","Поднять навыки до максимума","Porta le abilità al massimo","Fertigkeiten maximieren"],
  mall: ["Ir al Mall","Teleport to the Mall","Ir ao Mall","Переместиться в Mall","Vai al Mall","Zur Mall teleportieren"],
  chat: ["Usar el chat del servidor","Use realm chat","Usar o chat do servidor","Открыть чат сервера","Usa la chat del server","Realmchat nutzen"],
  reset: ["Reiniciar bandas","Reset raids","Reiniciar raides","Сбросить рейды","Azzera le incursioni","Schlachtzüge zurücksetzen"],
  buff: ["Recibir los beneficios del reino","Get realm buffs","Receber os bônus do reino","Получить усиления сервера","Ottieni i potenziamenti del reame","Realm-Buffs erhalten"],
  bank: ["Abrir el banco personal","Open your bank","Abrir seu banco","Открыть личный банк","Apri la banca personale","Persönliche Bank öffnen"],
  repair: ["Reparar todo el equipo","Repair all gear","Reparar o equipamento","Починить экипировку","Ripara l’equipaggiamento","Ausrüstung reparieren"],
  combat: ["Salir del combate","Leave combat","Sair de combate","Выйти из боя","Esci dal combattimento","Kampf verlassen"],
  commands: ["Comandos","Commands","Comandos","Команды","Comandi","Befehle"],
  commandsIntro: ["Busca un comando, cópialo y pégalo en el chat del juego.","Find an action and paste the command into in-game chat.","Busque uma ação e cole o comando no chat do jogo.","Найди действие и вставь команду в игровой чат.","Cerca un’azione e incolla il comando nella chat di gioco.","Suche eine Aktion und füge den Befehl im Spielchat ein."],
  locate: ["Escribe el nombre exacto de un objetivo cercano","Enter the exact name of a nearby target","Digite o nome exato de um alvo próximo","Введи точное имя ближайшей цели","Inserisci il nome esatto di un bersaglio vicino","Gib den genauen Namen eines Ziels in der Nähe ein"],
  copy: ["Copiar","Copy","Copiar","Копировать","Copia","Kopieren"],
  copied: ["Copiado","Copied","Copiado","Скопировано","Copiato","Kopiert"],
  manual: ["Selecciona y copia el texto.","Select and copy the text.","Selecione e copie o texto.","Выдели и скопируй текст.","Seleziona e copia il testo.","Text markieren und kopieren."],
  search: ["Buscar comando","Search commands","Buscar comando","Поиск команды","Cerca comando","Befehl suchen"],
  all: ["Todos","All","Todos","Все","Tutti","Alle"],
  general: ["General","General","Geral","Общие","Generali","Allgemein"],
  used: ["Tiempo jugado con tu personaje","Character playtime","Tempo de jogo do personagem","Время игры персонажем","Tempo giocato con il personaggio","Spielzeit des Charakters"],
  reload: ["Recargar la interfaz","Reload the interface","Recarregar a interface","Перезагрузить интерфейс","Ricarica l’interfaccia","Oberfläche neu laden"],
  invite: ["Añade el nombre del jugador para invitarlo al grupo","Add a player’s name to invite them to your party","Adicione o nome do jogador para convidá-lo ao grupo","Добавь имя игрока, чтобы пригласить его в группу","Aggiungi il nome del giocatore da invitare al gruppo","Füge den Spielernamen für die Gruppeneinladung hinzu"],
  empty: ["No hay resultados con esos filtros.","No results match your filters.","Nenhum resultado para esses filtros.","По этим фильтрам ничего не найдено.","Nessun risultato con questi filtri.","Keine Treffer für diese Filter."],
  account: ["Mi cuenta","My account","Minha conta","Мой аккаунт","Il mio account","Mein Konto"],
} as const satisfies Record<string, readonly [string,string,string,string,string,string]>;

export function commandText(language: AppLanguage) {
  const index = supportedLngs.indexOf(language);
  return (key: keyof typeof strings): string => strings[key][index];
}
