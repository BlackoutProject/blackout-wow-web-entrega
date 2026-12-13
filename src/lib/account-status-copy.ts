export const accountStatusCopy = {
  es: {
    title: "Estado de mi cuenta", access: "Acceso al juego", normal: "Sin baneo activo",
    permanent: "Baneo permanente", temporary: "Baneo temporal", since: "Desde", until: "Hasta", reason: "Motivo",
    plan: "Membresía Donor", standard: "Sin VIP", standardInfo: "Los objetos Donor individuales se consultan en el juego.",
    level: "Nivel", vip: "VIP", plus: "VIP Plus", lifetime: "Permanente · Todos tus personajes",
    benefits: "Ver beneficios", chat: "Chat del juego", open: "Sin silencio activo", muted: "Silenciado",
    nextLogin: "Al entrar al juego", play: "Tiempo jugado", highest: "Nivel más alto", total: "Todos los personajes del reino actual",
    support: "Consultar en Discord", refreshed: "Consultado", refresh: "Actualizar", checking: "Consultando el reino…",
    unavailable: "No pudimos consultar tu membresía ni tus sanciones. Vuelve a intentarlo en unos minutos.",
    pending: "Por ahora, el equipo de Blackout puede confirmar tu membresía y las sanciones de tu cuenta por Discord.",
    review: "Para revisar esta sanción, contacta con el equipo de Blackout. Nunca compartas tu contraseña ni códigos.",
    stale: "No se pudo actualizar. Los datos corresponden a la última consulta.", unknown: "Sin confirmar",
    web: "Perfil web", connection: "Conexión al juego", help: "Recuperar acceso por correo"
  },
  en: {
    title: "My account status", access: "Game access", normal: "No active ban",
    permanent: "Permanent ban", temporary: "Temporary ban", since: "From", until: "Until", reason: "Reason",
    plan: "Donor membership", standard: "No VIP", standardInfo: "Check individual Donor items in the game.",
    level: "Level", vip: "VIP", plus: "VIP Plus", lifetime: "Permanent · All your characters",
    benefits: "View benefits", chat: "In-game chat", open: "No active mute", muted: "Muted",
    nextLogin: "On next game login", play: "Time played", highest: "Highest level", total: "All characters on the current realm",
    support: "Contact us on Discord", refreshed: "Checked", refresh: "Refresh", checking: "Checking the realm…",
    unavailable: "We couldn’t check your membership or restrictions. Try again in a few minutes.",
    pending: "For now, the Blackout team can confirm your membership and any account restrictions on Discord.",
    review: "To review this restriction, contact the Blackout team. Never share passwords or codes.",
    stale: "Couldn’t refresh. Showing the last known status.", unknown: "Unconfirmed",
    web: "Web profile", connection: "Game connection", help: "Recover access by email"
  },
  pt: {
    title: "Estado da minha conta", access: "Acesso ao jogo", normal: "Sem banimento ativo",
    permanent: "Banimento permanente", temporary: "Banimento temporário", since: "Desde", until: "Até", reason: "Motivo",
    plan: "Plano Donor", standard: "Sem VIP", standardInfo: "Consulte os itens Donor individuais no jogo.",
    level: "Nível", vip: "VIP", plus: "VIP Plus", lifetime: "Permanente · Todos os seus personagens",
    benefits: "Ver benefícios", chat: "Chat do jogo", open: "Sem silenciamento ativo", muted: "Silenciado",
    nextLogin: "Ao entrar no jogo", play: "Tempo de jogo", highest: "Nível mais alto", total: "Todos os personagens do reino atual",
    support: "Falar no Discord", refreshed: "Consultado", refresh: "Atualizar", checking: "Consultando o reino…",
    unavailable: "Não foi possível consultar seu plano ou suas restrições. Tente novamente em alguns minutos.",
    pending: "Por enquanto, a equipe do Blackout pode confirmar seu plano e as restrições da conta pelo Discord.",
    review: "Para revisar esta restrição, entre em contato com a equipe do Blackout. Nunca compartilhe sua senha ou códigos.",
    stale: "Não foi possível atualizar. Os dados são da última consulta.", unknown: "Sem confirmação",
    web: "Perfil do site", connection: "Conexão com o jogo", help: "Recuperar acesso por e-mail"
  }
} as const;

export function accountCopy(language: string) {
  return accountStatusCopy[language.startsWith("es") ? "es" : language.startsWith("pt") ? "pt" : "en"];
}
