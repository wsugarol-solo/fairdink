// FairDink Simulation: 13 players, 2 active courts, varied game history
// Paste this into your browser console while on the FairDink app, then refresh.

(function () {
  const uid = () => crypto.randomUUID();
  const now = Date.now();

  const names = [
    'Alex', 'Blake', 'Casey', 'Drew', 'Emery',
    'Finley', 'Jordan', 'Morgan', 'Riley', 'Sage',
    'Taylor', 'Quinn', 'Avery'
  ];

  // Build 13 players with varied game history to simulate mid-session
  // Some have played 2-3 games, others 1, benchwarmers get roundsWaited > 0
  const playerData = [
    // [name, wins, losses, gamesPlayed, roundsWaited, consecutiveGames, status]
    ['Alex',   2, 1, 3, 0, 1, 'playing'],
    ['Blake',  1, 2, 3, 0, 1, 'playing'],
    ['Casey',  2, 0, 2, 0, 1, 'playing'],
    ['Drew',   0, 2, 2, 0, 1, 'playing'],
    ['Emery',  1, 1, 2, 0, 1, 'playing'],
    ['Finley', 1, 1, 2, 0, 1, 'playing'],
    ['Jordan', 2, 1, 3, 0, 1, 'playing'],
    ['Morgan', 1, 2, 3, 0, 1, 'playing'],
    ['Riley',  1, 0, 1, 1, 0, 'active'],  // sat out 1 round
    ['Sage',   0, 1, 1, 1, 0, 'active'],  // sat out 1 round
    ['Taylor', 1, 1, 2, 0, 0, 'active'],  // just finished, back in queue
    ['Quinn',  0, 0, 0, 2, 0, 'active'],  // waited 2 rounds, hasn't played yet
    ['Avery',  0, 1, 1, 1, 0, 'active'],  // sat out 1 round
  ];

  const players = playerData.map(([name, wins, losses, gamesPlayed, roundsWaited, consecutiveGames, status]) => ({
    id: uid(),
    name,
    rating: 0,
    ratingMode: 'OFF',
    status,
    gamesPlayed,
    roundsWaited,
    consecutiveGames,
    manualSwapBoost: false,
    paid: true,
    paymentMethod: 'Cash',
    wins,
    losses,
    pointsFor: wins * 11 + Math.floor(Math.random() * 5),
    pointsAgainst: losses * 11 + Math.floor(Math.random() * 5),
    partnersPlayed: {},
    opponentsPlayed: {},
    fixedPartnerId: null,
    restGamesRemaining: 0,
    queuedAt: status === 'active' ? now - (roundsWaited * 15 * 60000) : null,
  }));

  // Assign IDs by name for easy reference
  const byName = Object.fromEntries(players.map(p => [p.name, p]));

  // Court 1: Alex & Casey vs Drew & Emery
  const court1Match = {
    id: uid(),
    courtId: '', // filled below
    team1: { players: [byName['Alex'], byName['Casey']] },
    team2: { players: [byName['Drew'], byName['Emery']] },
    score1: 0,
    score2: 0,
    startedAt: now - 7 * 60000, // started 7 min ago
  };

  // Court 2: Blake & Jordan vs Finley & Morgan
  const court2Match = {
    id: uid(),
    courtId: '', // filled below
    team1: { players: [byName['Blake'], byName['Jordan']] },
    team2: { players: [byName['Finley'], byName['Morgan']] },
    score1: 0,
    score2: 0,
    startedAt: now - 4 * 60000, // started 4 min ago
  };

  const court1Id = uid();
  const court2Id = uid();
  court1Match.courtId = court1Id;
  court2Match.courtId = court2Id;

  const courts = [
    {
      id: court1Id,
      name: 'Court 1',
      activeMatch: court1Match,
      slots: [null, null, null, null],
    },
    {
      id: court2Id,
      name: 'Court 2',
      activeMatch: court2Match,
      slots: [null, null, null, null],
    },
  ];

  // Realistic match history: 4 past games spread across the 2 courts
  const matchHistory = [
    // Game 1: Alex+Jordan beat Blake+Quinn 11-7
    {
      id: uid(), courtId: court1Id,
      team1: { players: [byName['Alex'], byName['Jordan']] },
      team2: { players: [byName['Blake'], byName['Quinn']] },
      score1: 11, score2: 7, startedAt: now - 45 * 60000,
    },
    // Game 2: Casey+Drew beat Riley+Avery 11-5
    {
      id: uid(), courtId: court2Id,
      team1: { players: [byName['Casey'], byName['Drew']] },
      team2: { players: [byName['Riley'], byName['Avery']] },
      score1: 11, score2: 5, startedAt: now - 44 * 60000,
    },
    // Game 3: Emery+Finley beat Taylor+Sage 11-9
    {
      id: uid(), courtId: court1Id,
      team1: { players: [byName['Emery'], byName['Finley']] },
      team2: { players: [byName['Taylor'], byName['Sage']] },
      score1: 11, score2: 9, startedAt: now - 29 * 60000,
    },
    // Game 4: Morgan+Quinn beat Casey+Blake 11-8
    {
      id: uid(), courtId: court2Id,
      team1: { players: [byName['Morgan'], byName['Quinn']] },
      team2: { players: [byName['Casey'], byName['Blake']] },
      score1: 11, score2: 8, startedAt: now - 28 * 60000,
    },
  ];

  const state = {
    state: {
      players,
      courts,
      settings: {
        courtCount: 2,
        rotationMode: 'SOCIAL_MIX',
        ratingMode: 'OFF',
        skillBalancing: false,
        maxConsecutiveGames: 2,
        currencySymbol: '₱',
        sessionFee: 150,
        openPlayFee: 100,
        courtRentalFee: 50,
        clubName: 'Demo Club',
        sessionName: 'Morning Open Play',
        ratingsHidden: false,
        scoringMatch: true,
        gameDuration: 15,
        splitFee: false,
      },
      matchHistory,
      meetEnded: false,
      darkMode: false,
      sessionCode: 'SIM001',
    },
    version: 2,
  };

  localStorage.setItem('fairdink-session', JSON.stringify(state));
  console.log('✅ Simulation state injected. Refresh the page to load it.');
  console.log('Players on Court 1:', 'Alex & Casey vs Drew & Emery');
  console.log('Players on Court 2:', 'Blake & Jordan vs Finley & Morgan');
  console.log('Queue (5 players):', 'Riley, Sage, Taylor, Quinn, Avery');
})();
