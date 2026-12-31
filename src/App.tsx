import { TopBar } from "./components/TopBar.tsx";

export default function App() {
  return (
    <>
      <TopBar />
      <main>
        <h1>Gigs in London</h1>
        <p className="lede">There are no gigs here yet.</p>
      </main>
    </>
  );
}
