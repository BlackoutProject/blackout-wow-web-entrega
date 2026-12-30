import { supportedLngs, type AppLanguage } from "@/i18n/settings";

// es, en, pt-BR, ru, it, de, fr
const strings = {
  skill: ["Maximizar habilidades","Maximize skills","Maximizar habilidades","Повысить навыки до максимума","Porta le abilità al massimo","Fertigkeiten maximieren", "Maximiser les compétences"],
  mall: ["Teletransporte al Mall","Teleport to Mall","Teleporte para o Mall","Телепортация в Mall","Teletrasporto al Mall","Zur Mall teleportieren", "Se téléporter au Mall"],
  chat: ["Chat global","Global chat","Chat global","Общий чат","Chat globale","Globaler Chat", "Chat mondial"],
  reset: ["Reiniciar raids","Reset raids","Reiniciar raides","Сбросить рейды","Reimposta le incursioni","Schlachtzüge zurücksetzen", "Réinitialiser les raids"],
  buff: ["Buffs del servidor","Server buffs","Buffs do servidor","Баффы сервера","Potenziamenti del server","Server-Buffs", "Améliorations du serveur"],
  vbuff: ["Buffs exclusivos VIP","VIP buffs","Buffs exclusivos VIP","VIP-баффы","Potenziamenti VIP","VIP-Buffs", "Améliorations VIP"],
  bank: ["Abrir banco","Open bank","Abrir banco","Открыть банк","Apri la banca","Bank öffnen", "Ouvrir la banque"],
  repair: ["Reparar equipamiento","Repair gear","Reparar equipamento","Починить экипировку","Ripara l’equipaggiamento","Ausrüstung reparieren", "Réparer l’équipement"],
  combat: ["Salir de combate","Leave combat","Sair de combate","Выйти из боя","Esci dal combattimento","Kampf verlassen", "Quitter le combat"],
  commands: ["Comandos","Commands","Comandos","Команды","Comandi","Befehle", "Commandes"],
  commandsIntro: ["Busca un comando, cópialo y pégalo en el chat del juego.","Find an action and paste the command into in-game chat.","Busque uma ação e cole o comando no chat do jogo.","Найди действие и вставь команду в игровой чат.","Cerca un’azione e incolla il comando nella chat di gioco.","Suche eine Aktion und füge den Befehl im Spielchat ein.", "Trouve une action, copie la commande et colle-la dans le chat du jeu."],
  copy: ["Copiar","Copy","Copiar","Копировать","Copia","Kopieren", "Copier"],
  copied: ["Copiado","Copied","Copiado","Скопировано","Copiato","Kopiert", "Copié"],
  manual: ["Selecciona y copia el texto.","Select and copy the text.","Selecione e copie o texto.","Выдели и скопируй текст.","Seleziona e copia il testo.","Text markieren und kopieren.", "Sélectionne le texte et copie-le."],
  search: ["Buscar comando","Search commands","Buscar comando","Поиск команды","Cerca comando","Befehl suchen", "Filtrer les commandes"],
  all: ["Todos","All","Todos","Все","Tutti","Alle", "Tous"],
  general: ["General","General","Geral","Общие","Generali","Allgemein", "Général"],
  empty: ["No hay resultados con esos filtros.","No results match your filters.","Nenhum resultado para esses filtros.","По этим фильтрам ничего не найдено.","Nessun risultato con questi filtri.","Keine Treffer für diese Filter.", "Aucun résultat pour ces filtres."],
  account: ["Mi cuenta","My account","Minha conta","Мой аккаунт","Il mio account","Mein Konto", "Mon compte"],
} as const satisfies Record<string, readonly [string,string,string,string,string,string,string]>;

export function commandText(language: AppLanguage) {
  const index = supportedLngs.indexOf(language);
  return (key: keyof typeof strings): string => strings[key][index];
}
