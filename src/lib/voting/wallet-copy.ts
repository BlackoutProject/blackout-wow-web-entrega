import { resolveAppLanguage } from "@/i18n/settings";
import type { VoteClickSummary } from "./directory";

const copy = {
  es: {
    title: "Tus Vote Coins", account: "Cuenta", total: "Saldo total", active: "Registro activo", alias: "Alias del ranking",
    loading: "Consultando tu saldo…", unavailable: "No se pudo consultar el saldo", activation: "Vote Coins pendientes de activación", paused: "Pendiente de activación", history: "Historial de puntos",
    historyNote: "Últimos 20 movimientos", empty: "Aún no tienes movimientos.",
    refresh: "Actualizar saldo", vote: "Ir a votar", view: "Ver saldo e historial en Mi cuenta",
    note: "Los Vote Coins se usan solo en la web.",
    notReady: "El registro de puntos no responde. Puedes reintentar el voto y consultar el saldo más tarde.",
    session: "Tu sesión ha caducado. Vuelve a entrar para consultar tu saldo y registrar puntos.",
    unlinked: "No se ha podido vincular este saldo a tu cuenta. Contacta con el equipo de Blackout en Discord.",
    error: "No se pudo actualizar el saldo. Vuelve a intentarlo antes de votar.",
    historyUnavailable: "El historial aparecerá cuando podamos consultar tu cuenta.",
    login: "Volver a iniciar sesión", noPoints: "Sin puntos", guest: "Entra para sumar",
    opened: "Página abierta sin registrar puntos. Consulta el aviso de tu saldo antes de volver a votar.",
  },
  en: {
    title: "Your Vote Coins", account: "Account", total: "Total balance", active: "Points recording active", alias: "Leaderboard alias",
    loading: "Loading your balance…", unavailable: "Could not load your balance", activation: "Vote Coins activation pending", paused: "Activation pending", history: "Points history",
    historyNote: "Latest 20 entries", empty: "You have no transactions yet.",
    refresh: "Refresh balance", vote: "Go vote", view: "View balance and history in My account",
    note: "Vote Coins are for website use only.",
    notReady: "The coin service isn’t responding. You can retry your vote and check the balance later.",
    session: "Your session has expired. Sign in again to check your balance and record points.",
    unlinked: "We could not link this balance to your account. Contact the Blackout team on Discord.",
    error: "Couldn’t update your balance. Try again before voting.",
    historyUnavailable: "Your history will appear when we can check your account.",
    login: "Sign in again", noPoints: "No points", guest: "Sign in to earn",
    opened: "Page opened without recording points. Check the balance notice before voting again.",
  },
  pt: {
    title: "Seus Vote Coins", account: "Conta", total: "Saldo total", active: "Registro ativo", alias: "Apelido no ranking",
    loading: "Consultando seu saldo…", unavailable: "Não foi possível consultar o saldo", activation: "Ativação de Vote Coins pendente", paused: "Ativação pendente", history: "Histórico de pontos",
    historyNote: "Últimos 20 movimentos", empty: "Você ainda não tem movimentações.",
    refresh: "Atualizar saldo", vote: "Ir votar", view: "Ver saldo e histórico em Minha conta",
    note: "Os Vote Coins são usados apenas no site.",
    notReady: "O registro de pontos não responde. Tente votar de novo e consulte seu saldo mais tarde.",
    session: "Sua sessão expirou. Entre novamente para consultar seu saldo e registrar pontos.",
    unlinked: "Não foi possível vincular este saldo à sua conta. Contate a equipe de Blackout no Discord.",
    error: "Não foi possível atualizar o saldo. Tente novamente antes de votar.",
    historyUnavailable: "Seu histórico aparecerá quando pudermos consultar sua conta.",
    login: "Entrar novamente", noPoints: "Sem pontos", guest: "Entre para acumular",
    opened: "Página aberta sem registrar pontos. Consulte o aviso do saldo antes de votar novamente.",
  },
  ru: {
    title: "Твои Vote Coins", account: "Аккаунт", total: "Общий баланс", active: "Начисление активно", alias: "Псевдоним в рейтинге",
    loading: "Загрузка баланса…", unavailable: "Не удалось загрузить баланс", activation: "Ожидается активация Vote Coins", paused: "Ожидается активация", history: "История начислений",
    historyNote: "Последние 20 записей", empty: "Пока нет операций.",
    refresh: "Обновленный остаток", vote: "Голосовать", view: "Баланс и история в личном кабинете",
    note: "Vote Coins действуют только на сайте.",
    notReady: "Сервис монет не отвечает. Повтори попытку и проверь баланс позже.",
    session: "Ваш сеанс закончился.",
    unlinked: "Не удалось связать баланс с аккаунтом. Обратись к команде Blackout в Discord.",
    error: "Не удалось обновить баланс. Повтори попытку перед голосованием.",
    historyUnavailable: "Ваша история появится, когда мы сможем проверить ваш счет.",
    login: "Войти снова", noPoints: "Нет баллов", guest: "Подписывайтесь, чтобы заработать",
    opened: "Страница открыта без начисления очков. Проверь сообщение о балансе перед повторным голосованием.",
  },
  it: {
    title: "Le tue Vote Coins", account: "Account", total: "Saldo totale", active: "Accrediti attivi", alias: "Alias in classifica",
    loading: "Caricamento saldo…", unavailable: "Impossibile caricare il saldo", activation: "Attivazione Vote Coins in attesa", paused: "Attivazione in attesa", history: "Cronologia punti",
    historyNote: "Ultime 20 operazioni", empty: "Non ci sono ancora movimenti.",
    refresh: "Aggiorna equilibrio", vote: "Vai al voto", view: "Saldo e cronologia nel mio account",
    note: "Le Vote Coins sono valide solo sul sito.",
    notReady: "Il servizio delle monete non risponde. Riprova a votare e controlla il saldo più tardi.",
    session: "La tua sessione è scaduta. Accedi di nuovo per controllare il tuo saldo e registrare i punti.",
    unlinked: "Non è stato possibile associare il saldo all’account. Contatta il team di Blackout su Discord.",
    error: "Impossibile aggiornare il saldo. Riprova prima di votare.",
    historyUnavailable: "La tua storia apparirà quando potremo controllare il tuo account.",
    login: "Accedi di nuovo", noPoints: "Nessun punto", guest: "Accedi per guadagnare",
    opened: "Pagina aperta senza registrare punti. Controlla l’avviso sul saldo prima di votare di nuovo.",
  },
  de: {
    title: "Deine Vote Coins", account: "Konto", total: "Gesamtguthaben", active: "Gutschriften aktiv", alias: "Ranglistenalias",
    loading: "Guthaben wird geladen…", unavailable: "Guthaben konnte nicht geladen werden", activation: "Vote Coins noch nicht aktiv", paused: "Aktivierung ausstehend", history: "Punkteverlauf",
    historyNote: "Letzte 20 Einträge", empty: "Noch keine Buchungen.",
    refresh: "Balance aktualisieren", vote: "Zur Abstimmung", view: "Guthaben und Verlauf unter „Mein Konto“",
    note: "Vote Coins gelten nur auf der Website.",
    notReady: "Der Münzdienst antwortet nicht. Versuche es erneut und prüfe dein Guthaben später.",
    session: "Ihre Sitzung ist abgelaufen. Melden Sie sich erneut an, um Ihre Balance zu überprüfen und Punkte aufzuzeichnen.",
    unlinked: "Das Guthaben konnte deinem Konto nicht zugeordnet werden. Kontaktiere das Blackout-Team auf Discord.",
    error: "Guthaben konnte nicht aktualisiert werden. Versuche es vor der Abstimmung erneut.",
    historyUnavailable: "Ihre Geschichte erscheint, wenn wir Ihr Konto überprüfen können.",
    login: "Erneut anmelden", noPoints: "Keine Punkte", guest: "Melden Sie sich an um zu verdienen",
    opened: "Seite ohne Punktegutschrift geöffnet. Prüfe vor dem nächsten Versuch den Hinweis zum Guthaben.",
  },
  fr: {
    title: "Tes Vote Coins", account: "Compte", total: "Solde total", active: "Enregistrement des points actif", alias: "Alias du classement",
    loading: "Chargement du solde…", unavailable: "Impossible de charger le solde", activation: "Activation des Vote Coins en attente", paused: "Activation en attente", history: "Historique des points",
    historyNote: "20 dernières opérations", empty: "Aucune opération pour le moment.",
    refresh: "Actualiser le solde", vote: "Aller voter", view: "Voir le solde et l’historique dans « Mon compte »",
    note: "Les Vote Coins sont utilisables uniquement sur le site.",
    notReady: "Le service de Vote Coins ne répond pas. Tu peux réessayer de voter et consulter ton solde plus tard.",
    session: "Ta session a expiré. Reconnecte-toi pour consulter ton solde et enregistrer tes points.",
    unlinked: "Impossible de lier ce solde à ton compte. Contacte l’équipe de Blackout sur Discord.",
    error: "Impossible d’actualiser le solde. Réessaie avant de voter.",
    historyUnavailable: "Ton historique apparaîtra dès que ton compte aura pu être vérifié.",
    login: "Se reconnecter", noPoints: "Aucun point", guest: "Connecte-toi pour gagner des points",
    opened: "Page ouverte sans attribution de points. Consulte le message concernant ton solde avant de voter à nouveau.",
  },
};

export const queueCopy = {
  es: { label: "Por confirmar", recent: "Monedas nuevas", note: "Voto registrado. Falta comprobar la espera anterior.", missing: "El saldo anterior aún no está disponible." },
  en: { label: "Pending", recent: "New coins", note: "Vote recorded. We still need to check the previous cooldown.", missing: "Your previous balance is temporarily unavailable." },
  pt: { label: "Pendente", recent: "Novas moedas", note: "Voto registrado. Falta verificar o intervalo anterior.", missing: "O saldo anterior ainda não está disponível." },
  ru: { label: "На проверке", recent: "Новые монеты", note: "Голос записан. Осталось проверить предыдущий интервал.", missing: "Прежний баланс временно недоступен." },
  it: { label: "In verifica", recent: "Nuove monete", note: "Voto registrato. Dobbiamo verificare l’intervallo precedente.", missing: "Il saldo precedente non è ancora disponibile." },
  de: { label: "Ausstehend", recent: "Neue Münzen", note: "Stimme erfasst. Die vorherige Wartezeit wird noch geprüft.", missing: "Der frühere Kontostand ist vorübergehend nicht verfügbar." },
  fr: { label: "En attente", recent: "Nouvelles pièces", note: "Vote enregistré. Le délai du vote précédent reste à vérifier.", missing: "Ton solde précédent est temporairement indisponible." },
};

export function walletDisplay(summary: VoteClickSummary | null, language: string) {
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
