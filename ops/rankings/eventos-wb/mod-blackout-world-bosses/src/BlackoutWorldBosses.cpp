// Optional World Boss collector for realms already using the SQL time/PvP/creature sampler.
#include "Config.h"
#include "Creature.h"
#include "DatabaseEnv.h"
#include "KillRewarder.h"
#include "Log.h"
#include "Player.h"
#include "ScriptMgr.h"
#include "WorldSession.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <iterator>

namespace
{
constexpr uint32 BossEntries[] = {
    50800, 50801, 50802, 50803, 50804, 50805,
    50806, 50807, 50821, 50969, 2000000, 2000003,
    2000004, 2000005, 2000006, 2000007, 2000008, 2000009,
    2000010, 2000011, 2000012, 2000013, 2000014, 2000015,
    2000016, 2000017, 2000018, 2000019, 2000020, 2000021,
    2000022, 2000023, 2000024, 2000025, 2000026, 2000027,
    2000104, 2000105, 2000106, 2000107, 2000108, 2000109,
    2000110, 2000111, 2000112, 2000113
};
static_assert(std::size(BossEntries) == 46);
std::atomic<bool> enabled{false};

class WorldBossLog final : public WorldScript
{
    uint32 elapsed = 0;
public:
    WorldBossLog() : WorldScript("BlackoutWorldBossLog") {}

    void OnStartup() override
    {
        if (!sConfigMgr->GetOption<bool>("BlackoutWorldBosses.Enable", false))
            return;
        if (sConfigMgr->GetOption<bool>("BlackoutRankings.Enable", false))
        {
            LOG_ERROR("server.loading", "World Boss collector disabled: a second collector is enabled.");
            return;
        }
        auto check = CharacterDatabase.Query("SELECT COUNT(*) FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA=DATABASE() AND DATABASE()='acore_characters_new' "
            "AND TABLE_NAME IN ('blackout_wb_credit','blackout_wb_status') AND TABLE_TYPE='BASE TABLE'");
        if (!check || (*check)[0].Get<uint64>() != 2)
        {
            LOG_ERROR("server.loading", "World Boss collector disabled: check schema and tables.");
            return;
        }
        CharacterDatabase.DirectExecute("INSERT INTO blackout_wb_status (id,started_at,last_seen_at) "
            "VALUES (1,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE last_seen_at=UTC_TIMESTAMP(6)");
        enabled = true;
    }

    void OnUpdate(uint32 diff) override
    {
        if (!enabled)
            return;
        elapsed += diff;
        if (elapsed < 60000)
            return;
        elapsed = 0;
        CharacterDatabase.Execute("UPDATE blackout_wb_status SET last_seen_at=UTC_TIMESTAMP(6) WHERE id=1");
    }
};

class WorldBossCredit final : public PlayerScript
{
public:
    WorldBossCredit() : PlayerScript("BlackoutWorldBossCredit") {}

    // Called by KillRewarder once per eligible player, including the group.
    // Never iterate that group again and never subscribe to a second death hook.
    void OnPlayerRewardKillRewarder(Player* player, KillRewarder* reward, bool, float&) override
    {
        if (!enabled || !player || !reward || !reward->GetVictim())
            return;
        Creature* victim = reward->GetVictim()->ToCreature();
        if (!victim || !std::binary_search(std::begin(BossEntries), std::end(BossEntries), victim->GetEntry()))
            return;
        if (victim->IsPet() || !player->GetSession() || player->GetSession()->GetSecurity() != SEC_PLAYER ||
            player->InBattleground() || !reward->GetKiller())
            return;
        // Match the group corpse rule of KillRewarder::_RewardKillCredit.
        if (reward->GetKiller()->GetGroup() && !player->IsAlive() && player->GetCorpse())
            return;
        // Capture the UTC instant before queueing. Separate spawns can die at
        // the same instant, and a respawn can reuse the same creature GUID.
        auto micros = std::chrono::duration_cast<std::chrono::microseconds>(
            std::chrono::system_clock::now().time_since_epoch()).count();
        CharacterDatabase.Execute("INSERT INTO blackout_wb_credit (guid,npc_entry,spawn_guid,occurred_at) "
            "VALUES ({},{},{},TIMESTAMPADD(MICROSECOND,{},'1970-01-01 00:00:00.000000')) "
            "ON DUPLICATE KEY UPDATE guid=guid",
            player->GetGUID().GetCounter(), victim->GetEntry(), victim->GetGUID().GetCounter(), micros);
    }
};
}

void Addmod_blackout_world_bossesScripts()
{
    new WorldBossLog();
    new WorldBossCredit();
}
