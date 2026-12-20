export interface Project {
  id: string;
  title: string;
  description: string;
  techStack: string[];
  category: "web" | "mobile" | "ml" | "other";
  imageUrl?: string;
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
  year: number;
  accentColor?: "cyan" | "magenta";
  /** Detail page: a few short paragraphs. */
  about?: string[];
  /** Detail page: key features, one line each. */
  highlights?: string[];
  /** Detail page: images, in order. "phone" is a tall screenshot, "square" a 1:1 image. */
  gallery?: ProjectImage[];
  /** Detail page: extra links such as a write-up. */
  links?: { label: string; href: string }[];
}

export interface ProjectImage {
  src: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  shape: "phone" | "square";
}

export const projects: Project[] = [
  // {
  //   id: "portfolio",
  //   title: "edwardlin.dev",
  //   description:
  //     "This portfolio — a dark, cyberpunk-aesthetic site built with Next.js 14, Framer Motion, and a custom canvas particle system with mouse-reactive animations.",
  //   techStack: ["Next.js", "TypeScript", "Framer Motion", "Tailwind CSS", "Lenis"],
  //   category: "web",
  //   liveUrl: "https://edwardlin.dev",
  //   githubUrl: "https://github.com/Edward9292/edwardlin.dev",
  //   featured: true,
  //   year: 2025,
  //   accentColor: "cyan",
  // },
  {
    id: "ontario-parks",
    title: "Ontario Parks Audio Tour",
    description:
      "Mobile audio-tour app for Ontario Parks with authentication, and Google Maps location-triggered audio.",
    techStack: ["JavaScript", "React Native", "Node.js", "Expo"],
    category: "mobile",
    githubUrl: "https://github.com/Edward9292/ontario-parks-app",
    featured: true,
    year: 2023,
    accentColor: "cyan",
    about: [
      "A React Native app that turns a trip through Ontario into a guided audio tour. It was built in collaboration with Ontario Parks.",
      "As you travel, the app uses your location to play narrated stories about the parks, cultural sites and points of interest around you, so you learn about the landscapes, cultures and histories you are passing through.",
    ],
    highlights: [
      "Interactive map of points of interest across Ontario parks and the areas around them",
      "Audio that plays automatically based on GPS location, in full-length or short \"hook\" versions",
      "Filters for cultural, agricultural, natural, historical and Indigenous points of interest",
      "Optional accounts that sync preferences across devices, or guest access with no sign-up",
      "React Native with Expo on the front end and a Node.js back end, running on iOS and Android",
    ],
    gallery: [
      { src: "/projects/ontario-parks/map.jpg", alt: "Map screen of the Ontario Parks Audio Tour app", caption: "Map", width: 1080, height: 2280, shape: "phone" },
      { src: "/projects/ontario-parks/settings.jpg", alt: "Preference settings screen of the app", caption: "Settings", width: 1080, height: 2280, shape: "phone" },
      { src: "/projects/ontario-parks/login.jpg", alt: "Login screen of the app", caption: "Login", width: 1080, height: 2280, shape: "phone" },
    ],
  },
  {
    id: "cartoongan",
    title: "CartoonGAN",
    description:
      "Built a GAN-based machine learning model that turns real images into cartoon-style visuals.",
    techStack: ["Python", "PyTorch", "OpenCV", "NumPy"],
    category: "ml",
    githubUrl: "https://github.com/Edward9292/CartoonGAN",
    featured: true,
    year: 2023,
    accentColor: "magenta",
    about: [
      "CartoonGAN is a generative adversarial network that turns real-world photos into cartoon-style images.",
      "The goal of this project was to understand how CartoonGAN works in detail, recreate it from the paper, and try to optimize the model.",
    ],
    highlights: [
      "Trained on about 1,800 cartoon images and about 2,000 real-world photographs",
      "A second copy of the cartoon set, with edges smoothed by a Gaussian filter, helps the model learn the clean edges cartoons have",
      "The generator turns photos into cartoons, and the discriminator judges whether the result looks like a real cartoon",
      "Built with PyTorch, OpenCV and NumPy, with a full write-up in the project report",
    ],
    gallery: [
      { src: "/projects/cartoongan/photo-1.png", alt: "Input photo of a vintage plane propeller", caption: "Input photo", width: 256, height: 256, shape: "square" },
      { src: "/projects/cartoongan/cartoon-1.png", alt: "The same propeller photo after CartoonGAN", caption: "CartoonGAN output", width: 256, height: 256, shape: "square" },
      { src: "/projects/cartoongan/photo-3.jpg", alt: "Second input photo", caption: "Input photo", width: 256, height: 256, shape: "square" },
      { src: "/projects/cartoongan/cartoon-3.png", alt: "The second photo after CartoonGAN", caption: "CartoonGAN output", width: 256, height: 256, shape: "square" },
    ],
    links: [
      { label: "Project report (PDF)", href: "https://github.com/Edward9292/CartoonGAN/blob/main/report.pdf" },
    ],
  },
];

export function getProject(id: string): Project | undefined {
  return projects.find((p) => p.id === id);
}
