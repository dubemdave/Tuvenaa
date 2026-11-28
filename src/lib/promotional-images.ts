export const promotionalImages = {
  music: {
    src: "/images/music.png",
    alt: "A woman listening through headphones in violet light",
    label: "Playing Music",
  },
  skills: {
    src: "/images/digital-skills.png",
    alt: "A man working on a laptop at a violet-lit desk",
    label: "Digital skills",
  },
  culture: {
    src: "/images/cultural-exchange.png",
    alt: "Two people wearing headphones and sharing a tablet",
    label: "Guided language activities",
  },
} as const;

export const promotionalSlides = Object.values(promotionalImages);
