import { resolveAppLanguage } from "@/i18n/settings";

const copy = {
  es: {
    title: "Tus Vote Coins", account: "Cuenta", total: "Saldo total", active: "Registro activo", alias: "Alias del ranking",
    loading: "Consultando tu saldo…", unavailable: "No se pudo consultar el saldo", activation: "Vote Coins pendientes de activación", paused: "Pendiente de activación", history: "Historial de puntos",
    historyNote: "Últimos 20 movimientos · guardados en tu cuenta web", empty: "Todavía no tienes clics registrados.",
    refresh: "Actualizar saldo", vote: "Ir a votar", view: "Ver saldo e historial en Mi cuenta",
    note: "Un saldo compartido por toda tu cuenta. Por ahora, los Vote Coins se usan solo en la web.",
    notReady: "El registro de Vote Coins aún no está activado. Los botones estarán disponibles cuando podamos guardar tus puntos.",
    session: "Tu sesión ha caducado. Vuelve a entrar para consultar tu saldo y registrar puntos.",
    unlinked: "No se ha podido vincular este saldo a tu cuenta. Contacta con el equipo de Blackout en Discord.",
    error: "No se puede consultar el registro de puntos. El saldo no está confirmado; vuelve a intentarlo.",
    historyUnavailable: "El historial aparecerá cuando podamos consultar tu cuenta.",
    login: "Volver a iniciar sesión", noPoints: "Sin puntos", guest: "Entra para sumar",
    opened: "Página abierta sin registrar puntos. Consulta el aviso de tu saldo antes de volver a votar.",
  },
  en: {
    title: "Your Vote Coins", account: "Account", total: "Total balance", active: "Points recording active", alias: "Leaderboard alias",
    loading: "Loading your balance…", unavailable: "Could not load your balance", activation: "Vote Coins activation pending", paused: "Activation pending", history: "Points history",
    historyNote: "Latest 20 entries · saved to your web account", empty: "You have no recorded clicks yet.",
    refresh: "Refresh balance", vote: "Go vote", view: "View balance and history in My account",
    note: "One balance for your whole account. For now, Vote Coins are only used on the website.",
    notReady: "Vote Coins recording is not activated yet. Voting buttons will be available when we can save your points.",
    session: "Your session has expired. Sign in again to check your balance and record points.",
    unlinked: "We could not link this balance to your account. Contact the Blackout team on Discord.",
    error: "The points ledger is unavailable. Your balance is unconfirmed; please try again.",
    historyUnavailable: "Your history will appear when we can check your account.",
    login: "Sign in again", noPoints: "No points", guest: "Sign in to earn",
    opened: "Page opened without recording points. Check the balance notice before voting again.",
  },
  pt: {
    title: "Seus Vote Coins", account: "Conta", total: "Saldo total", active: "Registro ativo", alias: "Apelido no ranking",
    loading: "Consultando seu saldo…", unavailable: "Não foi possível consultar o saldo", activation: "Ativação de Vote Coins pendente", paused: "Ativação pendente", history: "Histórico de pontos",
    historyNote: "Últimos 20 movimentos · salvos na sua conta web", empty: "Você ainda não tem cliques registrados.",
    refresh: "Atualizar saldo", vote: "Ir votar", view: "Ver saldo e histórico em Minha conta",
    note: "Um saldo para toda a sua conta. Por enquanto, os Vote Coins são usados somente na web.",
    notReady: "O registro de Vote Coins ainda não está ativado. Os botões estarão disponíveis quando pudermos salvar seus pontos.",
    session: "Sua sessão expirou. Entre novamente para consultar seu saldo e registrar pontos.",
    unlinked: "Não foi possível vincular este saldo à sua conta. Contate a equipe de Blackout no Discord.",
    error: "Não foi possível consultar o registro de pontos. O saldo não está confirmado; tente novamente.",
    historyUnavailable: "Seu histórico aparecerá quando pudermos consultar sua conta.",
    login: "Entrar novamente", noPoints: "Sem pontos", guest: "Entre para acumular",
    opened: "Página aberta sem registrar pontos. Consulte o aviso do saldo antes de votar novamente.",
  },
};

export function voteWalletCopy(language: string) { return copy[resolveAppLanguage(language)]; }
export function voteWalletError(language: string, code: string | null) {
  const c = voteWalletCopy(language);
  return code === "not_ready" ? c.notReady : code === "session_expired" ? c.session : code === "account_unlinked" ? c.unlinked : c.error;
}
