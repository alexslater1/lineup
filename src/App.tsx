import { useEffect } from "react";
import { TopBar } from "./components/TopBar.tsx";
import { useHash } from "./components/useHash.ts";
import { useOwner } from "./data/useOwner.ts";
import {
  isDiary,
  parseAdding,
  parseGig,
  parsePastGig,
  parsePending,
  parseWeek,
} from "./lib/route.ts";
import { Calendar } from "./pages/Calendar.tsx";
import { Diary } from "./pages/Diary.tsx";
import { Login } from "./pages/Login.tsx";
import { Stats } from "./pages/Stats.tsx";

export default function App() {
  const hash = useHash();
  const owner = useOwner();
  const onLogin = hash === "#/login";

  useEffect(() => {
    // Replaced, so the back button doesn't return to the login screen
    if (owner && onLogin) window.location.replace("#");
  }, [owner, onLogin]);

  return (
    <>
      <TopBar owner={owner} />
      <main>
        {owner === null ? (
          <p className="lede">Loading…</p>
        ) : onLogin && !owner ? (
          <Login reason="Only the owner of this site can mark artists and gigs." />
        ) : hash === "#/stats" ? (
          <Stats />
        ) : isDiary(hash) ? (
          <Diary
            // Loads again after logging in or out, as only the owner has notes
            key={owner ? "owner" : "visitor"}
            gigId={parsePastGig(hash)}
            adding={hash === "#/diary/add"}
            editable={owner}
          />
        ) : (
          <Calendar
            // Loads again after logging in or out, as the owner sees more gigs
            key={owner ? "owner" : "visitor"}
            week={parseWeek(hash)}
            gigId={parseGig(hash)}
            pendingOpen={parsePending(hash)}
            adding={parseAdding(hash)}
            editable={owner}
          />
        )}
      </main>
      <footer>
        Listings come from Ticketmaster, DICE, The List and venues' own sites,
        and are updated every night. A few are added by hand. This site doesn't
        collect anything about visitors.
      </footer>
    </>
  );
}
