"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { type KeyboardEvent, useState } from "react";
import { promotionalSlides } from "@/lib/promotional-images";

export function PromoCarousel() {
  const [active, setActive] = useState(0);
  const total = promotionalSlides.length;

  function move(offset: number) {
    setActive((current) => (current + offset + total) % total);
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    switch (event.key) {
      case "ArrowLeft":
        move(-1);
        break;
      case "ArrowRight":
        move(1);
        break;
      case "Home":
        setActive(0);
        break;
      case "End":
        setActive(total - 1);
        break;
      default:
        return;
    }

    event.preventDefault();
  }

  return (
    <section
      className="promo-carousel"
      aria-label="Featured activity images"
      aria-roledescription="carousel"
      onKeyDown={handleKey}
    >
      <div className="promo-images">
        {promotionalSlides.map(({ src, alt }, index) => (
          <div
            key={src}
            className="promo-slide"
            data-active={index === active}
            aria-hidden={index !== active}
          >
            <Image
              src={src}
              alt={alt}
              fill
              preload={index === 0}
              sizes="(max-width: 880px) 100vw, (max-width: 1280px) 72vw, 840px"
            />
          </div>
        ))}
      </div>

      <div className="promo-caption">
        <p aria-live="polite" aria-atomic="true">
          <span className="sr-only">Slide {active + 1} of {total}. </span>
          {promotionalSlides[active].label}
        </p>
      </div>

      <div className="promo-controls">
        <div className="promo-indicators" role="group" aria-label="Choose a slide">
          {promotionalSlides.map(({ label }, index) => (
            <button
              key={label}
              type="button"
              aria-label={`Show slide ${index + 1}: ${label}`}
              aria-current={index === active ? true : undefined}
              onClick={() => setActive(index)}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="promo-arrows" role="group" aria-label="Slide controls">
          <button type="button" aria-label="Previous slide" onClick={() => move(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next slide" onClick={() => move(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
