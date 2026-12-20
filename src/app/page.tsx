import { Hero } from "@/components/sections/Hero";
import { Lab } from "@/components/sections/Lab";
import { Projects } from "@/components/sections/Projects";
import { Resume } from "@/components/sections/Resume";
import { Hobbies } from "@/components/sections/Hobbies";
import { Footer } from "@/components/sections/Footer";
import { SHOW_HOBBIES } from "@/data/config";

export default function Home() {
  return (
    <main className="relative">
      <div className="relative z-10">
        <Hero />
        <Lab />
        <Projects />
        <Resume />
        {SHOW_HOBBIES && <Hobbies />}
        <Footer />
      </div>
    </main>
  );
}
