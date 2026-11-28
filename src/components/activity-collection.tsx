import Image from "next/image";
import { activities } from "@/lib/activities";

export function ActivityCollection() {
  return (
    <div className="category-grid">
      {activities.map(({ id, title, description, fee, image, sizes, icon: Icon }) => (
        <article className={`category-card category-${id}`} key={id}>
          <div className="category-visual">
            {image ? (
              <Image
                src={image.src}
                alt={image.alt}
                fill
                loading="lazy"
                sizes={sizes}
              />
            ) : (
              <div className="category-illustration" aria-hidden="true">
                <Icon size={68} strokeWidth={1.15} />
              </div>
            )}
          </div>
          <div className="category-content">
            <div className="category-icon"><Icon size={21} aria-hidden="true" /></div>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
              <p className="service-fee"><span>Service fee</span><strong>{fee}</strong></p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
