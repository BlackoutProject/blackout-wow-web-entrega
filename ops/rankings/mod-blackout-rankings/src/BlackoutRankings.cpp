// Blackout monthly activity. No browser write endpoint and no lifetime-counter backfill.
#include "ScriptMgr.h"
#include "Player.h"
#include "Creature.h"
#include "WorldSession.h"
#include "DatabaseEnv.h"
#include "Config.h"
#include "Log.h"
#include <chrono>
#include <algorithm>
#include <ctime>
#include <map>
#include <mutex>
#include <random>
#include <sstream>
#include <iomanip>
#include <iterator>

namespace {
using Clock = std::chrono::system_clock;
struct Counts {
    uint64 pvp=0, creatures=0, played=0;
    std::map<uint32,uint64> worldBosses;
};
// Creature template IDs, independent of rank and dungeon flags.
constexpr uint32 WorldBossEntries[] = {
    50800, 50801, 50802, 50803, 50804, 50805,
    50806, 50807, 50821, 50969, 2000000, 2000003,
    2000004, 2000005, 2000006, 2000007, 2000008, 2000009,
    2000010, 2000011, 2000012, 2000013, 2000014, 2000015,
    2000016, 2000017, 2000018, 2000019, 2000020, 2000021,
    2000022, 2000023, 2000024, 2000025, 2000026, 2000027,
    2000104, 2000105, 2000106, 2000107, 2000108, 2000109,
    2000110, 2000111, 2000112, 2000113,
};
struct Session {
    std::string key;
    Clock::time_point last;
    uint64 flushMs=0;
    std::map<std::string,Counts> months;
};
std::mutex guard;
std::map<uint32,Session> sessions;
bool enabled=false;
std::tm Utc(std::time_t value) {
    std::tm out{};
#ifdef _WIN32
    gmtime_s(&out,&value);
#else
    gmtime_r(&value,&out);
#endif
    return out;
}
std::string Month(Clock::time_point value) {
    auto tm=Utc(Clock::to_time_t(value)); char buffer[11];
    std::strftime(buffer,sizeof(buffer),"%Y-%m-01",&tm); return buffer;
}
Clock::time_point NextMonth(Clock::time_point value) {
    auto tm=Utc(Clock::to_time_t(value)); tm.tm_mon++; tm.tm_mday=1; tm.tm_hour=tm.tm_min=tm.tm_sec=0;
#ifdef _WIN32
    return Clock::from_time_t(_mkgmtime(&tm));
#else
    return Clock::from_time_t(timegm(&tm));
#endif
}
std::string Token() {
    std::random_device random; std::ostringstream stream;
    for (unsigned i=0;i<4;i++) stream << std::hex << std::setfill('0') << std::setw(8) << uint32(random());
    return stream.str();
}
bool Eligible(Player* player) { return player && player->GetSession() && player->GetSession()->GetSecurity()==SEC_PLAYER; }
void Advance(Session& session,Clock::time_point now) {
    // Never double-credit a backwards clock correction. Split a continuous login at UTC month boundaries.
    while (session.last < now) {
        auto stop=std::min(now,NextMonth(session.last));
        auto elapsed=std::chrono::duration_cast<std::chrono::milliseconds>(stop-session.last).count();
        session.months[Month(session.last)].played += uint64(elapsed);
        session.last=stop;
    }
}
void Save(uint32 guid,Session const& session) {
    for (auto const& [month,count] : session.months) {
        // All interpolated values are numeric, generated hexadecimal, or UTC dates.
        // Absolute session totals + GREATEST make retries and out-of-order async saves idempotent.
        CharacterDatabase.Execute("INSERT INTO blackout_ranking_session "
          "(session_key,guid,month_start,pvp_kills,creature_kills,played_ms,updated_at) "
          "VALUES('{}',{},'{}',{},{},{},UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE "
          "pvp_kills=GREATEST(pvp_kills,VALUES(pvp_kills)),creature_kills=GREATEST(creature_kills,VALUES(creature_kills)),"
          "played_ms=GREATEST(played_ms,VALUES(played_ms)),updated_at=UTC_TIMESTAMP(6)",
          session.key,guid,month,count.pvp,count.creatures,count.played);
        for (auto const& [entry,kills] : count.worldBosses) {
            CharacterDatabase.Execute("INSERT INTO blackout_world_boss_session "
              "(session_key,guid,month_start,npc_entry,kills) VALUES('{}',{},'{}',{},{}) "
              "ON DUPLICATE KEY UPDATE kills=GREATEST(kills,VALUES(kills))",
              session.key,guid,month,entry,kills);
        }
    }
}
void Kill(Player* player,Creature* creature) {
    if (!enabled || !Eligible(player)) return;
    std::lock_guard<std::mutex> lock(guard);
    auto it=sessions.find(player->GetGUID().GetCounter()); if (it==sessions.end()) return;
    auto& count=it->second.months[Month(Clock::now())];
    if (!creature) { ++count.pvp; return; }
    ++count.creatures;
    auto const entry = creature->GetEntry();
    if (std::binary_search(std::begin(WorldBossEntries),std::end(WorldBossEntries),entry))
        ++count.worldBosses[entry];
}
class RankingWorld final : public WorldScript {
    uint32 elapsed=0;
public:
    RankingWorld():WorldScript("BlackoutRankingWorld"){}
    void OnStartup() override {
        if (!sConfigMgr->GetOption<bool>("BlackoutRankings.Enable",false)) return;
        auto db=CharacterDatabase.Query("SELECT DATABASE()");
        if (!db || (*db)[0].Get<std::string>()!="acore_characters_new") {
            LOG_ERROR("server.loading","Blackout rankings disabled: unexpected character database."); return;
        }
        auto tables=CharacterDatabase.Query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() "
          "AND table_name IN ('blackout_ranking_session','blackout_ranking_status','blackout_world_boss_session')");
        if (!tables || (*tables)[0].Get<uint64>()!=3) {
            LOG_ERROR("server.loading","Blackout rankings disabled: run preparation SQL first."); return;
        }
        CharacterDatabase.DirectExecute("INSERT INTO blackout_ranking_status VALUES(1,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6)) "
          "ON DUPLICATE KEY UPDATE last_seen_at=UTC_TIMESTAMP(6)");
        enabled=true;
    }
    void OnUpdate(uint32 diff) override {
        if (!enabled) return;
        elapsed+=diff;
        if (elapsed>=60000) { elapsed=0; CharacterDatabase.Execute("UPDATE blackout_ranking_status SET last_seen_at=UTC_TIMESTAMP(6) WHERE id=1"); }
    }
};
class RankingPlayer final : public PlayerScript {
public:
    RankingPlayer():PlayerScript("BlackoutRankingPlayer"){}
    void OnPlayerLogin(Player* player) override {
        if (!enabled || !Eligible(player)) return;
        std::lock_guard<std::mutex> lock(guard);
        auto guid=player->GetGUID().GetCounter();
        // A duplicate login callback must not replace a live session or lose its counters.
        if (!sessions.count(guid)) sessions.emplace(guid,Session{Token(),Clock::now(),0,{}});
    }
    void OnPlayerUpdate(Player* player,uint32 diff) override {
        if (!enabled) return;
        std::lock_guard<std::mutex> lock(guard);
        auto guid=player->GetGUID().GetCounter();
        auto it=sessions.find(guid); if (it==sessions.end()) return;
        it->second.flushMs+=diff;
        if (it->second.flushMs>=60000) { Advance(it->second,Clock::now()); Save(guid,it->second); it->second.flushMs=0; }
    }
    void OnPlayerLogout(Player* player) override {
        if (!enabled) return;
        std::lock_guard<std::mutex> lock(guard);
        auto guid=player->GetGUID().GetCounter(); auto it=sessions.find(guid); if (it==sessions.end()) return;
        Advance(it->second,Clock::now()); Save(guid,it->second); sessions.erase(it);
    }
    void OnPlayerPVPKill(Player* killer,Player* killed) override {
        if (killer==killed || !Eligible(killed) || !Eligible(killer) || killer->GetSession()->GetAccountId()==killed->GetSession()->GetAccountId()) return;
        Kill(killer,nullptr);
    }
    void OnPlayerCreatureKillCredit(Player* player,Creature* creature) override {
        if (!creature || creature->IsPet()) return;
        Kill(player,creature);
    }
};
}
void AddBlackoutRankingScripts() { new RankingWorld(); new RankingPlayer(); }
