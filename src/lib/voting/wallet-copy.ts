import { resolveAppLanguage } from "@/i18n/settings";
import type { VoteClickSummary } from "./directory";

const copy = {
  es: {
    title: "Tus Vote Tokens", account: "Cuenta", total: "Saldo disponible", active: "Registro activo", alias: "Alias del ranking",
    loading: "Consultando tu saldo…", unavailable: "No se pudo consultar el saldo", activation: "Vote Tokens pendientes de activación", paused: "Pendiente de activación", history: "Historial de movimientos",
    historyNote: "Últimos 20 movimientos", empty: "Aún no tienes movimientos.",
    refresh: "Actualizar saldo", vote: "Ir a votar", view: "Ver saldo e historial en Mi cuenta",
    note: "Tu saldo se guarda en tu cuenta de Blackout.",
    notReady: "No pudimos consultar tus Vote Tokens. Vuelve a intentarlo en unos minutos.",
    session: "Tu sesión ha caducado. Vuelve a entrar para consultar tu saldo.",
    unlinked: "No se ha podido vincular este saldo a tu cuenta. Contacta con el equipo de Blackout en Discord.",
    error: "No se pudo actualizar el saldo. Vuelve a intentarlo antes de votar.",
    historyUnavailable: "El historial aparecerá cuando podamos consultar tu cuenta.",
    login: "Volver a iniciar sesión", noPoints: "Sin token", guest: "Entra para sumar",
    opened: "Se abrió el sitio sin sumar un token. Revisa tu saldo antes de volver a votar.",
  },
  en: {
    title: "Your Vote Tokens", account: "Account", total: "Available balance", active: "Token credits active", alias: "Leaderboard alias",
    loading: "Loading your balance…", unavailable: "Could not load your balance", activation: "Vote Tokens activation pending", paused: "Activation pending", history: "Transaction history",
    historyNote: "Latest 20 entries", empty: "You have no transactions yet.",
    refresh: "Refresh balance", vote: "Go vote", view: "View balance and history in My account",
    note: "Your balance is saved to your Blackout account.",
    notReady: "We couldn’t load your Vote Tokens. Try again in a few minutes.",
    session: "Your session expired. Sign in again to check your balance.",
    unlinked: "We could not link this balance to your account. Contact the Blackout team on Discord.",
    error: "Couldn’t update your balance. Try again before voting.",
    historyUnavailable: "Your history will appear when we can check your account.",
    login: "Sign in again", noPoints: "No token", guest: "Sign in to earn",
    opened: "The site opened without crediting a token. Check your balance before voting again.",
  },
  pt: {
    title: "Seus Vote Tokens", account: "Conta", total: "Saldo disponível", active: "Registro ativo", alias: "Apelido no ranking",
    loading: "Consultando seu saldo…", unavailable: "Não foi possível consultar o saldo", activation: "Ativação de Vote Tokens pendente", paused: "Ativação pendente", history: "Histórico de movimentações",
    historyNote: "Últimos 20 movimentos", empty: "Você ainda não tem movimentações.",
    refresh: "Atualizar saldo", vote: "Ir votar", view: "Ver saldo e histórico em Minha conta",
    note: "Seu saldo fica salvo na sua conta do Blackout.",
    notReady: "Não foi possível consultar seus Vote Tokens. Tente de novo em alguns minutos.",
    session: "Sua sessão expirou. Entre novamente para consultar seu saldo.",
    unlinked: "Não foi possível vincular este saldo à sua conta. Contate a equipe de Blackout no Discord.",
    error: "Não foi possível atualizar o saldo. Tente novamente antes de votar.",
    historyUnavailable: "Seu histórico aparecerá quando pudermos consultar sua conta.",
    login: "Entrar novamente", noPoints: "Sem token", guest: "Entre para acumular",
    opened: "O site abriu sem creditar um token. Confira seu saldo antes de votar de novo.",
  },
  ru: {
    title: "Твои Vote Tokens", account: "Аккаунт", total: "Доступно", active: "Начисление активно", alias: "Псевдоним в рейтинге",
    loading: "Загрузка баланса…", unavailable: "Не удалось загрузить баланс", activation: "Ожидается активация Vote Tokens", paused: "Ожидается активация", history: "История начислений",
    historyNote: "Последние 20 записей", empty: "Пока нет операций.",
    refresh: "Обновить баланс", vote: "Голосовать", view: "Баланс и история в личном кабинете",
    note: "Баланс сохраняется на твоём аккаунте Blackout.",
    notReady: "Не удалось загрузить Vote Tokens. Повтори попытку через несколько минут.",
    session: "Сессия истекла. Войди снова, чтобы проверить баланс.",
    unlinked: "Не удалось связать баланс с аккаунтом. Обратись к команде Blackout в Discord.",
    error: "Не удалось обновить баланс. Повтори попытку перед голосованием.",
    historyUnavailable: "Ваша история появится, когда мы сможем проверить ваш счет.",
    login: "Войти снова", noPoints: "Без токена", guest: "Войди, чтобы получать токены",
    opened: "Сайт открыт без начисления токена. Проверь баланс перед следующим голосованием.",
  },
  it: {
    title: "I tuoi Vote Tokens", account: "Account", total: "Saldo disponibile", active: "Accredito attivo", alias: "Alias in classifica",
    loading: "Caricamento saldo…", unavailable: "Impossibile caricare il saldo", activation: "Attivazione Vote Tokens in attesa", paused: "Attivazione in attesa", history: "Cronologia dei movimenti",
    historyNote: "Ultime 20 operazioni", empty: "Non ci sono ancora movimenti.",
    refresh: "Aggiorna saldo", vote: "Vai al voto", view: "Saldo e cronologia nel mio account",
    note: "Il saldo viene salvato sul tuo account Blackout.",
    notReady: "Impossibile caricare i Vote Tokens. Riprova tra qualche minuto.",
    session: "La sessione è scaduta. Accedi di nuovo per controllare il saldo.",
    unlinked: "Non è stato possibile associare il saldo all’account. Contatta il team di Blackout su Discord.",
    error: "Impossibile aggiornare il saldo. Riprova prima di votare.",
    historyUnavailable: "La tua storia apparirà quando potremo controllare il tuo account.",
    login: "Accedi di nuovo", noPoints: "Nessun token", guest: "Accedi per guadagnare",
    opened: "Il sito si è aperto senza accreditare un token. Controlla il saldo prima di votare di nuovo.",
  },
  de: {
    title: "Deine Vote Tokens", account: "Konto", total: "Verfügbares Guthaben", active: "Gutschriften aktiv", alias: "Ranglistenalias",
    loading: "Guthaben wird geladen…", unavailable: "Guthaben konnte nicht geladen werden", activation: "Vote Tokens noch nicht aktiv", paused: "Aktivierung ausstehend", history: "Transaktionsverlauf",
    historyNote: "Letzte 20 Einträge", empty: "Noch keine Buchungen.",
    refresh: "Guthaben aktualisieren", vote: "Zur Abstimmung", view: "Guthaben und Verlauf unter „Mein Konto“",
    note: "Dein Guthaben ist in deinem Blackout-Konto gespeichert.",
    notReady: "Deine Vote Tokens konnten nicht geladen werden. Versuche es in ein paar Minuten erneut.",
    session: "Deine Sitzung ist abgelaufen. Melde dich erneut an, um dein Guthaben zu prüfen.",
    unlinked: "Das Guthaben konnte deinem Konto nicht zugeordnet werden. Kontaktiere das Blackout-Team auf Discord.",
    error: "Guthaben konnte nicht aktualisiert werden. Versuche es vor der Abstimmung erneut.",
    historyUnavailable: "Ihre Geschichte erscheint, wenn wir Ihr Konto überprüfen können.",
    login: "Erneut anmelden", noPoints: "Kein Token", guest: "Zum Sammeln anmelden",
    opened: "Seite ohne Token-Gutschrift geöffnet. Prüfe vor dem nächsten Versuch dein Guthaben.",
  },
  fr: {
    title: "Tes Vote Tokens", account: "Compte", total: "Solde disponible", active: "Crédit des tokens activé", alias: "Alias du classement",
    loading: "Chargement du solde…", unavailable: "Impossible de charger le solde", activation: "Activation des Vote Tokens en attente", paused: "Activation en attente", history: "Historique des transactions",
    historyNote: "20 dernières opérations", empty: "Aucune opération pour le moment.",
    refresh: "Actualiser le solde", vote: "Aller voter", view: "Voir le solde et l’historique dans « Mon compte »",
    note: "Ton solde est enregistré sur ton compte Blackout.",
    notReady: "Impossible de charger tes Vote Tokens. Réessaie dans quelques minutes.",
    session: "Ta session a expiré. Reconnecte-toi pour consulter ton solde.",
    unlinked: "Impossible de lier ce solde à ton compte. Contacte l’équipe de Blackout sur Discord.",
    error: "Impossible d’actualiser le solde. Réessaie avant de voter.",
    historyUnavailable: "Ton historique apparaîtra dès que ton compte aura pu être vérifié.",
    login: "Se reconnecter", noPoints: "Aucun jeton", guest: "Connecte-toi pour gagner des jetons",
    opened: "Le site s’est ouvert sans créditer de jeton. Vérifie ton solde avant de voter à nouveau.",
  },
};

export const queueCopy = {
  es: { label: "Por confirmar", recent: "Tokens nuevos", note: "Voto registrado. Falta comprobar la espera anterior.", missing: "El saldo anterior aún no está disponible." },
  en: { label: "Pending", recent: "New tokens", note: "Vote recorded. We still need to check the previous cooldown.", missing: "Your previous balance is temporarily unavailable." },
  pt: { label: "Pendente", recent: "Novos tokens", note: "Voto registrado. Falta verificar o intervalo anterior.", missing: "O saldo anterior ainda não está disponível." },
  ru: { label: "На проверке", recent: "Новые токены", note: "Голос записан. Осталось проверить предыдущий интервал.", missing: "Прежний баланс временно недоступен." },
  it: { label: "In verifica", recent: "Nuovi token", note: "Voto registrato. Dobbiamo verificare l’intervallo precedente.", missing: "Il saldo precedente non è ancora disponibile." },
  de: { label: "Ausstehend", recent: "Neue Tokens", note: "Stimme erfasst. Die vorherige Wartezeit wird noch geprüft.", missing: "Der frühere Kontostand ist vorübergehend nicht verfügbar." },
  fr: { label: "En attente", recent: "Nouveaux jetons", note: "Vote enregistré. Le délai du vote précédent reste à vérifier.", missing: "Ton solde précédent est temporairement indisponible." },
};

const received = {
  es: "Total recibido", en: "Total received", pt: "Total recebido", ru: "Всего получено",
  fr: "Total reçu", de: "Insgesamt erhalten", it: "Totale ricevuto",
};

export function walletDisplay(summary: VoteClickSummary | null, language: string) {
  if (summary?.receivedOnly) return {amount:summary.balance, label:received[resolveAppLanguage(language)], note:""};
  const text = queueCopy[resolveAppLanguage(language)];
  if (!summary || summary.balance !== null) return { amount: summary?.balance, label: "", note: "" };
  const count = summary.pendingCount ?? 0;
  const recent = summary.recentBalance ?? "0";
  if (!count && recent === "0") return { amount: null, label: "", note: text.missing };
  const pendingOnly = count > 0 && recent === "0";
  return {
    amount: pendingOnly ? String(count) : recent,
    label: pendingOnly ? text.label : text.recent,
    note: (count && !pendingOnly ? text.label + " · " + count + ". " : "") + text.missing,
  };
}

export function voteWalletCopy(language: string) { return copy[resolveAppLanguage(language)]; }
export function voteWalletError(language: string, code: string | null) {
  const c = voteWalletCopy(language);
  return code === "not_ready" ? c.notReady : code === "session_expired" ? c.session : code === "account_unlinked" ? c.unlinked : c.error;
}
