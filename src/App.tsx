import { TopBar } from "./components/TopBar.tsx";
import { useHash } from "./components/useHash.ts";
import { parseGig, parseWeek } from "./lib/route.ts";
import { Calendar } from "./pages/Calendar.tsx";

export default function App() {
  const hash = useHash();
  return (
    <>
      <TopBar />
      <main>
        <Calendar week={parseWeek(hash)} gigId={parseGig(hash)} />
      </main>
      <footer>
        Listings come from Ticketmaster and DICE, and are updated every night.
        This site doesn't collect anything about visitors.
      </footer>
    </>
  );
}
