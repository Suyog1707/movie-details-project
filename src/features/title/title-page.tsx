import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MediaRow, PosterItem } from "@/components/media/media-row";
import { PosterCard, Rating } from "@/components/media/poster-card";
import { getAvailability, markAvailable } from "@/server/services/library";
import { getTitle } from "@/server/tmdb/title";
import { TMDB_IMAGE_URL } from "@/shared/config";
import { formatRuntime, parseId } from "@/shared/media";
import type { MediaType, Person, Provider } from "@/shared/types";
import { ReviewSection } from "@/features/reviews/review-section";
import { EpisodeList } from "./episode-list";
import { TitleActions } from "./title-actions";
import { Trailer } from "./trailer";

async function load(type: MediaType, rawId: string) {
  const id = parseId(rawId);
  const title = id ? await getTitle(type, id) : null;
  if (!title) notFound();
  return title;
}

export async function titleMetadata(type: MediaType, rawId: string): Promise<Metadata> {
  const title = await load(type, rawId);
  return {
    title: title.year ? `${title.title} (${title.year})` : title.title,
    description: title.overview || undefined,
    openGraph: title.backdrop ? { images: [`${TMDB_IMAGE_URL}/w1280${title.backdrop}`] } : undefined,
  };
}

export async function TitlePage({ type, id }: { type: MediaType; id: string }) {
  const title = await load(type, id);
  const [limits, recommendations] = await Promise.all([
    getAvailability(type, title.id),
    markAvailable(title.recommendations),
  ]);
  const facts = [
    title.year,
    type === "movie"
      ? formatRuntime(title.runtime)
      : title.seasons.length > 0 && `${title.seasons.length} ${title.seasons.length === 1 ? "season" : "seasons"}`,
    title.languages.slice(0, 3).join(", "),
  ].filter(Boolean);

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <header className="relative isolate -mt-17 flex min-h-[min(44rem,88svh)] items-end pt-32">
        {title.backdrop && (
          <Image src={title.backdrop} alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[center_20%]" />
        )}
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-canvas via-canvas/70 to-canvas/20" />
        <div className="page-x w-full pb-4">
          <div className="max-w-3xl">
            {title.logo ? (
              <h1>
                {/* eslint-disable-next-line @next/next/no-img-element -- logos have no fixed shape */}
                <img src={`${TMDB_IMAGE_URL}/w500${title.logo}`} alt={title.title} className="max-h-36 max-w-[min(24rem,80%)]" />
              </h1>
            ) : (
              <h1 className="text-5xl leading-[1.02] font-bold tracking-tight sm:text-7xl">{title.title}</h1>
            )}
            {title.tagline && <p className="mt-4 text-lg text-ink-soft">{title.tagline}</p>}
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
              <Rating value={title.rating} />
              {facts.map((fact) => (
                <span key={String(fact)} className="tabular-nums">
                  {fact}
                </span>
              ))}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink-soft">
              {title.genres.map((genre) => (
                <Link
                  key={genre.id}
                  href={`/browse/${type}?genre=${genre.id}`}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center underline decoration-ink/30 underline-offset-4 hover:text-ink hover:decoration-ink"
                >
                  {genre.name}
                </Link>
              ))}
            </p>
            {title.overview && <p className="mt-2 max-w-[65ch] text-pretty text-ink-soft">{title.overview}</p>}
            <TitleActions
              type={type}
              id={title.id}
              title={title.title}
              limits={limits}
              firstSeason={title.seasons[0]?.number}
            />
          </div>
        </div>
      </header>

      {type === "tv" && title.seasons.length > 0 && <EpisodeList showId={title.id} seasons={title.seasons} startSeason={limits?.[0]?.season} />}

      {title.cast.length > 0 && <PeopleRow heading="Cast" people={title.cast} />}
      {title.trailerKey && <Trailer videoKey={title.trailerKey} title={title.title} />}
      {title.crew.length > 0 && <PeopleRow heading="Crew" people={title.crew} />}
      <Providers providers={title.providers} />

      <ReviewSection type={type} id={title.id} />

      {recommendations.length > 0 && (
        <MediaRow title="You might also like">
          {recommendations.map((item) => (
            <PosterItem key={item.id}>
              <PosterCard item={item} />
            </PosterItem>
          ))}
        </MediaRow>
      )}
    </article>
  );
}

function PeopleRow({ heading, people }: { heading: string; people: Person[] }) {
  return (
    <MediaRow title={heading} still>
      {people.map((person) => (
        <li key={person.id} className="w-28 shrink-0 snap-start sm:w-32">
          <div className="relative grid aspect-4/5 place-items-center overflow-hidden rounded-card bg-raised font-display text-3xl font-semibold text-ink-mute">
            {person.photo ? (
              <Image src={person.photo} alt="" fill sizes="128px" className="object-cover" />
            ) : (
              <span aria-hidden>{person.name.charAt(0)}</span>
            )}
          </div>
          <p className="mt-2 text-sm font-medium">{person.name}</p>
          <p className="text-xs text-ink-mute">{person.role}</p>
        </li>
      ))}
    </MediaRow>
  );
}

function Providers({ providers }: { providers: Record<"stream" | "rent" | "buy", Provider[]> }) {
  const groups = [
    { label: "Stream", list: providers.stream },
    { label: "Rent", list: providers.rent },
    { label: "Buy", list: providers.buy },
  ].filter((group) => group.list.length > 0);
  if (groups.length === 0) return null;
  return (
    <section className="page-x">
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Where else to watch in India</h2>
      <p className="mt-1 text-sm text-ink-mute">Data from JustWatch, through TMDB.</p>
      <div className="mt-5 flex flex-wrap gap-x-12 gap-y-6">
        {groups.map((group) => (
          <div key={group.label}>
            <h3 className="mb-2 text-sm font-medium text-ink-soft">{group.label}</h3>
            <ul className="flex flex-wrap gap-3">
              {group.list.map((provider) => (
                <li key={provider.id} className="flex items-center gap-2.5 text-sm">
                  {provider.logo && (
                    <Image src={provider.logo} alt="" width={40} height={40} className="size-10 rounded-lg object-cover" />
                  )}
                  {provider.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
