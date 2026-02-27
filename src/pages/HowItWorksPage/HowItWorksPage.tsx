import { motion } from 'framer-motion';

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-[#e8002d] mb-2">How It Works</h1>
          <p className="text-gray-400">
            Everything you need to know about the F1 betting platform
          </p>
        </motion.div>

        {/* Four-Stage Betting Flow */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">Four-Stage Betting Flow</h2>
          
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">Stage 1: Blind Bet</h3>
              <p className="text-gray-400 mb-2">
                Place your initial bets before practice sessions begin. Odds are hidden during
                this stage, making it a true test of your F1 knowledge.
              </p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>One bet per market (Race Winner, Podium Top 3, Fastest Lap)</li>
                <li>Odds displayed as "?"</li>
                <li>Mandatory to participate in later stages</li>
                <li>No modifications allowed</li>
              </ul>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Stage 2: Post-Practice (24 hours)</h3>
              <p className="text-gray-400 mb-2">
                After practice sessions, odds are revealed and you can modify your bets based on
                performance data.
              </p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Raise: Add more GP to your bet (no fee)</li>
                <li>Fold: Withdraw and get 90% back (10% fee)</li>
                <li>Switch: Change to different driver, keep 85% (15% fee)</li>
                <li>Minimum raise: 100 GP</li>
              </ul>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Stage 3: Post-Qualifying</h3>
              <p className="text-gray-400 mb-2">
                Final adjustments after qualifying, with higher fees. Window closes at race start.
              </p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Raise: Add more GP (no fee)</li>
                <li>Fold: Withdraw and get 80% back (20% fee)</li>
                <li>Switch: Change driver, keep 75% (25% fee)</li>
                <li>Minimum raise: 200 GP</li>
              </ul>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Stage 4: Race</h3>
              <p className="text-gray-400 mb-2">
                All bets are locked. Watch the race and wait for automatic settlement!
              </p>
            </div>
          </div>
        </motion.section>

        {/* Betting Markets */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">Betting Markets</h2>
          
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">Race Winner</h3>
              <p className="text-gray-400">
                Pick the driver who will win the race. Simple and straightforward.
              </p>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Podium Top 3</h3>
              <p className="text-gray-400 mb-2">
                Select 3 drivers you think will finish in the top 3 (any order).
              </p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>All 3 correct: Full payout (100%)</li>
                <li>2 correct: Partial payout (40%)</li>
                <li>1 or 0 correct: No payout</li>
              </ul>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Fastest Lap</h3>
              <p className="text-gray-400">
                Pick the driver who will set the fastest lap during the race.
              </p>
            </div>
          </div>
        </motion.section>

        {/* Odds Calculation */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">How Odds Work</h2>
          
          <p className="text-gray-400 mb-4">
            Odds are calculated dynamically based on the total GP pool distribution:
          </p>
          
          <div className="bg-[#0a0a0a] rounded-lg p-4 mb-4">
            <p className="font-mono text-center text-lg">
              Odds = Total Pool ÷ Total GP on Driver
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">Example:</h3>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Total pool for Race Winner market: 50,000 GP</li>
                <li>Total GP bet on Max Verstappen: 20,000 GP</li>
                <li>Odds for Verstappen: 50,000 ÷ 20,000 = 2.5x</li>
                <li>If you bet 1,000 GP and win: 1,000 × 2.5 = 2,500 GP payout</li>
              </ul>
            </div>

            <div className="bg-yellow-900/20 border border-yellow-900 rounded-lg p-4">
              <p className="text-yellow-400 font-semibold mb-2">Important:</p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Odds update in real-time as users place bets</li>
                <li>Popular drivers have lower odds (more GP bet on them)</li>
                <li>Underdogs have higher odds (less GP bet on them)</li>
                <li>All payouts are rounded down to nearest integer</li>
              </ul>
            </div>
          </div>
        </motion.section>

        {/* Fee Tables */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">Bet Modification Fees</h2>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#2a2a2a]">
                  <th className="text-left py-3 px-4">Action</th>
                  <th className="text-left py-3 px-4">Stage 2</th>
                  <th className="text-left py-3 px-4">Stage 3</th>
                </tr>
              </thead>
              <tbody className="text-gray-400">
                <tr className="border-b border-[#2a2a2a]">
                  <td className="py-3 px-4 font-semibold">Raise</td>
                  <td className="py-3 px-4">No fee (min 100 GP)</td>
                  <td className="py-3 px-4">No fee (min 200 GP)</td>
                </tr>
                <tr className="border-b border-[#2a2a2a]">
                  <td className="py-3 px-4 font-semibold">Fold</td>
                  <td className="py-3 px-4">10% fee (90% refund)</td>
                  <td className="py-3 px-4">20% fee (80% refund)</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold">Switch</td>
                  <td className="py-3 px-4">15% fee (85% transferred)</td>
                  <td className="py-3 px-4">25% fee (75% transferred)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </motion.section>

        {/* Settlement Rules */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">Settlement Rules</h2>
          
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">Automatic Settlement</h3>
              <p className="text-gray-400">
                After the race, results are automatically fetched from the OpenF1 API and all bets
                are settled within minutes. Payouts are added to your GP balance immediately.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">Payout Formula</h3>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>Race Winner: Bet Amount × Odds (if correct)</li>
                <li>Podium (3 correct): Bet Amount × Odds</li>
                <li>Podium (2 correct): Bet Amount × Odds × 0.4</li>
                <li>Podium (1 or 0 correct): 0</li>
                <li>Fastest Lap: Bet Amount × Odds (if correct)</li>
              </ul>
            </div>

            <div className="bg-blue-900/20 border border-blue-900 rounded-lg p-4">
              <p className="text-blue-400 font-semibold mb-2">Note:</p>
              <p className="text-gray-400">
                If automatic settlement fails, admins can manually enter results and trigger
                settlement. You'll be notified if this happens.
              </p>
            </div>
          </div>
        </motion.section>

        {/* FAQ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mb-8 bg-[#1a1a1a] rounded-lg p-6 border border-[#2a2a2a]"
        >
          <h2 className="text-2xl font-bold mb-4 text-[#e8002d]">Frequently Asked Questions</h2>
          
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">What are GP coins?</h3>
              <p className="text-gray-400">
                GP (Grand Prix) coins are virtual currency with no real monetary value. Everyone
                starts with 10,000 GP and competes throughout the season.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">Can I skip a race weekend?</h3>
              <p className="text-gray-400">
                Yes! Betting is optional. Your GP balance carries over to the next race.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">What if I run out of GP?</h3>
              <p className="text-gray-400">
                You can still view races and the leaderboard, but you won't be able to place bets
                until you earn more GP through winnings.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">Can I see other users' bets?</h3>
              <p className="text-gray-400">
                In Stage 1, all bets are hidden. In Stage 2, you can see driver selections (but
                not amounts). In Stage 3, everything is visible.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">How do I join?</h3>
              <p className="text-gray-400">
                This is a private platform. You need an invite code from an admin to register.
              </p>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
