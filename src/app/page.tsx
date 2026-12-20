import { Hero } from "@/components/sections/Hero";
import { Projects } from "@/components/sections/Projects";
import { Resume } from "@/components/sections/Resume";
import { Hobbies } from "@/components/sections/Hobbies";
import { Footer } from "@/components/sections/Footer";
import { SiteBackground } from "@/components/canvas/SiteBackground";
import { SHOW_HOBBIES } from "@/data/config";

export default function Home() {
  return (
    <main className="relative">
      {/* Mouse-reactive 3D scene fixed behind everything */}
      <SiteBackground />

      <div className="relative z-10">
        <Hero />
        <Projects />
        <Resume />
        {SHOW_HOBBIES && <Hobbies />}
        <Footer />
      </div>
    </main>
  );
}
