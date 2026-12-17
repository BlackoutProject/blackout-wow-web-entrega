export const accountStatusCopy = {
  es: {
    title: "Estado de mi cuenta", access: "Cuenta de juego", normal: "Activa", clear: "Sin baneo activo",
    gm: "Permisos de GM", yes: "Sí", no: "No", player: "Jugador", moderator: "Moderador", master: "Game Master", admin: "Administrador",
    permanent: "Baneada permanentemente", temporary: "Baneada temporalmente", since: "Desde", until: "Hasta", reason: "Motivo",
    plan: "Estado VIP", standard: "Sin VIP", standardInfo: "Cuenta estándar",
    level: "Nivel", vip: "VIP", plus: "VIP Plus", accountWide: "Para todos tus personajes",
    vipTitle: "Beneficios de VIP", plusTitle: "Beneficios de VIP Plus", compare: "Comparar VIP y VIP Plus",
    basePerks: "Incluido en VIP", extras: "Extras de VIP Plus", close: "Cerrar", commands: "Escribe estos comandos en el chat del juego.",
    benefits: "Ver beneficios", play: "Tiempo jugado", highest: "Nivel más alto", total: "Todos los personajes del reino actual",
    support: "Consultar en Discord", refreshed: "Consultado", refresh: "Actualizar", checking: "Consultando el reino…",
    unavailable: "No se pudo consultar el estado de tu cuenta. Pulsa Actualizar para reintentar.",
    linked: "Cuenta vinculada",
    profileStale: "No se pudo actualizar el perfil. Se muestran los últimos datos recibidos.",
    pending: "El reino aún no comparte el estado VIP, los permisos de GM, los baneos ni el tiempo jugado con la web.",
    review: "Para revisar esta sanción, contacta con el equipo de Blackout. Nunca compartas tu contraseña ni códigos.",
    stale: "No se pudo actualizar. Los datos corresponden a la última consulta.", unknown: "No disponible",
    web: "Perfil web", connection: "Conexión al juego", help: "Recuperar acceso por correo"
  },
  en: {
    title: "My account status", access: "Game account", normal: "Active", clear: "No active ban",
    gm: "GM permissions", yes: "Yes", no: "No", player: "Player", moderator: "Moderator", master: "Game Master", admin: "Administrator",
    permanent: "Permanently banned", temporary: "Temporarily banned", since: "From", until: "Until", reason: "Reason",
    plan: "VIP status", standard: "No VIP", standardInfo: "Standard account",
    level: "Level", vip: "VIP", plus: "VIP Plus", accountWide: "For all your characters",
    vipTitle: "VIP benefits", plusTitle: "VIP Plus benefits", compare: "Compare VIP and VIP Plus",
    basePerks: "Included with VIP", extras: "VIP Plus extras", close: "Close", commands: "Type these commands in the in-game chat.",
    benefits: "View benefits", play: "Time played", highest: "Highest level", total: "All characters on the current realm",
    support: "Contact us on Discord", refreshed: "Checked", refresh: "Refresh", checking: "Checking the realm…",
    unavailable: "We couldn’t check your account status. Select Refresh to try again.",
    linked: "Linked account",
    profileStale: "Couldn’t refresh your profile. Showing the last known details.",
    pending: "The realm isn’t sharing VIP status, GM permissions, bans or playtime with the website yet.",
    review: "To review this restriction, contact the Blackout team. Never share passwords or codes.",
    stale: "Couldn’t refresh. Showing the last known status.", unknown: "Unavailable",
    web: "Web profile", connection: "Game connection", help: "Recover access by email"
  },
  pt: {
    title: "Estado da minha conta", access: "Conta de jogo", normal: "Ativa", clear: "Sem banimento ativo",
    gm: "Permissões de GM", yes: "Sim", no: "Não", player: "Jogador", moderator: "Moderador", master: "Game Master", admin: "Administrador",
    permanent: "Banida permanentemente", temporary: "Banida temporariamente", since: "Desde", until: "Até", reason: "Motivo",
    plan: "Status VIP", standard: "Sem VIP", standardInfo: "Conta padrão",
    level: "Nível", vip: "VIP", plus: "VIP Plus", accountWide: "Para todos os seus personagens",
    vipTitle: "Benefícios VIP", plusTitle: "Benefícios VIP Plus", compare: "Comparar VIP e VIP Plus",
    basePerks: "Incluído no VIP", extras: "Extras do VIP Plus", close: "Fechar", commands: "Digite estes comandos no chat do jogo.",
    benefits: "Ver benefícios", play: "Tempo de jogo", highest: "Nível mais alto", total: "Todos os personagens do reino atual",
    support: "Falar no Discord", refreshed: "Consultado", refresh: "Atualizar", checking: "Consultando o reino…",
    unavailable: "Não foi possível consultar o estado da sua conta. Selecione Atualizar para tentar de novo.",
    linked: "Conta vinculada",
    profileStale: "Não foi possível atualizar o perfil. Estes são os últimos dados recebidos.",
    pending: "O reino ainda não compartilha o status VIP, as permissões de GM, os banimentos e o tempo de jogo com o site.",
    review: "Para revisar esta restrição, entre em contato com a equipe do Blackout. Nunca compartilhe sua senha ou códigos.",
    stale: "Não foi possível atualizar. Os dados são da última consulta.", unknown: "Indisponível",
    web: "Perfil do site", connection: "Conexão com o jogo", help: "Recuperar acesso por e-mail"
  }
} as const;

export function accountCopy(language: string) {
  return accountStatusCopy[language.startsWith("es") ? "es" : language.startsWith("pt") ? "pt" : "en"];
}
