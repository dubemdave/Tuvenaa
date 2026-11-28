import { BookOpen, Clapperboard, Earth, Laptop, Music2 } from "lucide-react";
import { promotionalImages } from "./promotional-images";

export const activities = [
  {
    id: "music", title: "Playing Music", icon: Music2, fee: "€10/session",
    description: "Listen closely, pick out rhythms and discover sounds across genres.",
    image: promotionalImages.music, sizes: "(max-width: 760px) 100vw, (max-width: 1240px) 60vw, 670px",
  },
  {
    id: "skills", title: "Remote Job", icon: Laptop, fee: "€50/week",
    description: "Practise everyday remote-work skills with guided digital exercises.",
    image: promotionalImages.skills, sizes: "(max-width: 540px) 100vw, (max-width: 1240px) 48vw, 480px",
  },
  {
    id: "kids", title: "Kids Assignment", icon: BookOpen, fee: "€5/each",
    description: "Explore age-appropriate learning exercises with a parent or guardian.",
    image: null, sizes: undefined,
  },
  {
    id: "video", title: "Celebrity Video", icon: Clapperboard, fee: "€5/video",
    description: "Put your pop culture knowledge to the test with video prompts and quizzes.",
    image: null, sizes: undefined,
  },
  {
    id: "culture", title: "Chat Foreigners", icon: Earth, fee: "Price on request/chat",
    description: "Explore new phrases and customs through planned guided language exercises. Live chat is unavailable.",
    image: promotionalImages.culture, sizes: "(max-width: 540px) 100vw, (max-width: 760px) 48vw, (max-width: 1240px) 34vw, 380px",
  },
] as const;

export const serviceFeeDisclosure = "Individual service fees are charged separately from the ₦6,500 one-time Premium membership. Service bookings and checkout are currently unavailable.";
