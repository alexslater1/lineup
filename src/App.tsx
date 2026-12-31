import { useEffect } from "react";
import { TopBar } from "./components/TopBar.tsx";
import { useHash } from "./components/useHash.ts";
import { useOwner } from "./data/useOwner.ts";
import { parseGig, parseWeek } from "./lib/route.ts";
import { Calendar } from "./pages/Calendar.tsx";
import { Login } from "./pages/Login.tsx";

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
        {onLogin && !owner ? (
          <Login reason="Only the owner of this site can mark artists." />
        ) : (
          <Calendar
            week={parseWeek(hash)}
            gigId={parseGig(hash)}
            editable={owner === true}
          />
        )}
      </main>
      <footer>
        Listings come from Ticketmaster and DICE, and are updated every night.
        This site doesn't collect anything about visitors.
      </footer>
    </>
  );
}
