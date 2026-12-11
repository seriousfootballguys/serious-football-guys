let league = null;
let scores = null;
const themeMusic = new Audio("./NFL on FOX - Version 2.mp3");
themeMusic.loop = true;
themeMusic.volume = 0.5;

let musicPlaying = false;
async function loadJSON(file) {
  const response = await fetch(file + "?v=" + Date.now());

  if (!response.ok) {
    throw new Error(`Could not load ${file}`);
  }

  return response.json();
}

async function start() {
  try {
    league = await loadJSON("./league.json");

    try {
      scores = await loadJSON(
        "https://raw.githubusercontent.com/seriousfootballguys/serious-football-guys/main/scores.json"
      ).catch(() => loadJSON("./scores.json"));
    } catch {
      scores = null;
    }

    document.querySelector("#status").textContent =
      scores ? "SCORES LOADED" : "LEAGUE ONLINE";
const dataNote = document.querySelector("#dataNote");

if (dataNote) {
  dataNote.textContent = scores
    ? "Latest scoring data loaded."
    : "Automated scoring is being configured.";
}
    render();
    renderTeams();
    renderSchedule();
    renderStandings();
  } catch (error) {
    console.error(error);

    document.querySelector("#status").textContent = "DATA ERROR";

    document.querySelector("#matchups").innerHTML =
      `<p>Unable to load league data: ${error.message}</p>`;
  }
}

function render() {
  const weekSelect = document.querySelector("#week");
  const week = weekSelect ? weekSelect.value : "1";

  const matchups = league.schedule[week] || [];

  const bonus =
    league.bonuses && league.bonuses[week]
      ? league.bonuses[week]
      : "No weekly bonus listed.";

  const bonusBox = document.querySelector("#bonus");
  if (bonusBox) {
    bonusBox.textContent = `★ 10-POINT WEEKLY BONUS ★ ${bonus}`;
  }

  const teamById = {};
  league.teams.forEach(team => {
    teamById[team.id] = team;
  });

  let html = `<h2>THIS WEEK'S MATCHUPS</h2>`;

  matchups.forEach(pair => {
  const team1 = teamById[pair[0]];
  const team2 = teamById[pair[1]];

  const score1 = getScore(week, team1.id);
  const score2 = getScore(week, team2.id);
  const bonus1 = getBonus(week, team1.id);
  const bonus2 = getBonus(week, team2.id);
  html += `
    <div class="card">
      <div class="teamline">
  <strong>${team1.name}</strong>
  <span class="score">${score1}</span>
  ${bonus1 ? `<span class="bonus-earned">${bonus1}</span>` : ""}
</div>

      <div class="versus">VS.</div>

     <div class="teamline">
  <strong>${team2.name}</strong>
  <span class="score">${score2}</span>
  ${bonus2 ? `<span class="bonus-earned">${bonus2}</span>` : ""}
</div>
    </div>
  `;
});
  
    document.querySelector("#matchups").innerHTML = html;
}

function getScore(week, teamId) {
  if (
    !scores ||
    !scores.weeks ||
    !scores.weeks[week] ||
    scores.weeks[week][teamId] === undefined
  ) {
    return "--";
  }

return Number(scores.weeks[week][teamId]).toFixed(2);
}

function getBonus(week, teamId) {
  if (
    !scores ||
    !scores.details ||
    !scores.details[week] ||
    !scores.details[week][teamId]
  ) {
    return "";
  }

  const bonus = Number(scores.details[week][teamId].bonus || 0);

  return bonus > 0 ? `+${bonus} BONUS` : "";
}
function renderTeams() {
  const teamGrid = document.querySelector("#teamGrid");

  if (!teamGrid || !league) {
    return;
  }

  teamGrid.innerHTML = league.teams.map(team => {
    const roster = Object.entries(team.roster)
      .map(([position, name]) => {
        return `<div><b>${position}:</b> ${name}</div>`;
      })
      .join("");

    return `
      <div class="card">
        <h3>${team.name}</h3>
        <div class="roster">${roster}</div>
      </div>
    `;
  }).join("");
}
function renderSchedule() {
  const sched = document.querySelector("#sched");

  if (!sched || !league) {
    return;
  }

  const teamById = {};

  league.teams.forEach(team => {
    teamById[team.id] = team;
  });

  sched.innerHTML = Object.entries(league.schedule)
    .map(([week, matchups]) => {
      const games = matchups
        .map(pair => {
          const team1 = teamById[pair[0]];
          const team2 = teamById[pair[1]];

          return `<div>${team1.name} vs. ${team2.name}</div>`;
        })
        .join("");

      return `
        <div class="weekrow">
          <b>WEEK ${week}</b>
          ${games}
        </div>
      `;
    })
    .join("");
}
function renderStandings() {
  const container = document.querySelector("#standingsTable");

  if (!container || !league || !scores || !scores.weeks) {
    return;
  }

  const standings = {};

  league.teams.forEach(team => {
    standings[team.id] = {
      id: team.id,
      name: team.name,
      wins: 0,
      losses: 0,
      ties: 0,
      points: 0
    };
  });

  const scoredWeeks = Object.keys(scores.weeks)
    .filter(week => Object.hasOwn(league.schedule, week))
    .map(Number)
    .sort((a, b) => a - b);

  const currentWeek = Math.max(...scoredWeeks);

  scoredWeeks
    .filter(week => week < currentWeek || week <= scores.finalizedThroughWeek)
    .forEach(week => {
      const weekScores = scores.weeks[String(week)];
      const matchups = league.schedule[String(week)] || [];

      matchups.forEach(([team1, team2]) => {
        const score1 = Number(weekScores[team1] || 0);
        const score2 = Number(weekScores[team2] || 0);

        standings[team1].points += score1;
        standings[team2].points += score2;

        if (score1 > score2) {
          standings[team1].wins++;
          standings[team2].losses++;
        } else if (score2 > score1) {
          standings[team2].wins++;
          standings[team1].losses++;
        } else {
          standings[team1].ties++;
          standings[team2].ties++;
        }
      });
    });

  const rows = Object.values(standings)
    .sort((a, b) => {
      if (b.wins !== a.wins) {
        return b.wins - a.wins;
      }

      return b.points - a.points;
    });

  const table = `
    <table>
      <thead>
        <tr>
          <th>RK</th>
          <th>TEAM</th>
          <th>RECORD</th>
          <th>PF</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((team, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${team.name}</td>
            <td>${team.wins}-${team.losses}${team.ties ? `-${team.ties}` : ""}</td>
            <td>${team.points.toFixed(2)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
  container.innerHTML = table;

  const playoffSeeds = document.querySelector("#playoffSeeds");
  if (playoffSeeds) {
    playoffSeeds.innerHTML = table;
  }
  renderPlayoffBracket(rows);
}

function playoffTiebreaker(first, second) {
  let wins = 0;
  let points = 0;

  for (const [week, matchups] of Object.entries(league.schedule)) {
    if (!matchups.some(pair => pair.includes(first.id) && pair.includes(second.id))) continue;

    const a = scores.weeks[week]?.[first.id];
    const b = scores.weeks[week]?.[second.id];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;

    wins += Math.sign(a - b);
    points += Math.round(a * 100) - Math.round(b * 100);
  }

  return wins || points;
}

function renderPlayoffBracket(standings) {
  const bracket = document.querySelector("#playoffBracket");
  if (!bracket) return;

  const seeds = standings.map((team, index) => ({ ...team, seed: index + 1 }));
  let matchups = [[0, 7], [3, 4], [1, 6], [2, 5]].map(
    pair => pair.map(index => seeds[index])
  );

  bracket.innerHTML = ["Quarterfinals", "Semifinals", "Championship"].map((title, index) => {
    const week = 14 + index;
    const final = scores.finalizedPlayoffWeeks?.includes(week);
    const winners = [];

    const cards = matchups.map(([first, second]) => {
      const score = team => team && scores.weeks[week]?.[team.id];
      const a = score(first);
      const b = score(second);
      const hasScores = Number.isFinite(a) && Number.isFinite(b);
      const tied = hasScores && a === b;
      const margin = final && hasScores ? (tied ? playoffTiebreaker(first, second) : a - b) : 0;
      const winner = margin > 0 ? first : margin < 0 ? second : null;
      winners.push(winner);

      const status = !hasScores ? "Awaiting scores"
        : !final ? "In progress"
        : !winner ? "Tied · ruling pending"
        : tied ? "Final · head-to-head tiebreaker" : "Final";
      const teamRows = [first, second].map(team => `
        <div class="playoff-team${team && team === winner ? " playoff-winner" : ""}">
          <span>${team ? `#${team.seed} ${team.name}` : "TBD"}</span>
          <span>${hasScores ? score(team).toFixed(2) : "—"}</span>
        </div>`).join("");

      return `<div class="card playoff-game">${teamRows}<div class="note">${status}</div></div>`;
    }).join("");

    matchups = [];
    for (let i = 0; i + 1 < winners.length; i += 2) {
      matchups.push([winners[i], winners[i + 1]]);
    }

    return `<section class="playoff-round" aria-label="${title}">
      <h3>${title} <small>Week ${week}</small></h3>${cards}
    </section>`;
  }).join("");
}
function startMusic() {
  themeMusic.play();
  musicPlaying = true;
}

function stopMusic() {
  themeMusic.pause();
  musicPlaying = false;
}
  
document.addEventListener("DOMContentLoaded", () => {
  const navButtons = document.querySelectorAll("nav button[data-view]");
  const sections = document.querySelectorAll("main > section");

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.view;

    sections.forEach(section => {
      section.hidden = section.id !== target;
    });
  });
});
  const weekSelect = document.querySelector("#week");

  if (weekSelect) {
    weekSelect.addEventListener("change", render);
  }

  const updateButton = document.querySelector("#updateScores");

  if (updateButton) {
    updateButton.addEventListener("click", start);
  }

    start();

  setInterval(start, 60 * 1000);
  const musicButton = document.querySelector("#musicToggle");

if (musicButton) {
  musicButton.addEventListener("click", () => {
    if (musicPlaying) {
      stopMusic();
      musicButton.textContent = "▶ PLAY MUSIC";
    } else {
      startMusic();
      musicButton.textContent = "■ STOP MUSIC";
    }
  });
}
});
