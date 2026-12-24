import { getTweet } from "react-tweet/api";

import {
  TweetCard,
  TweetCardText,
  TweetCardUnavailable,
  type TweetCardProps,
  type TweetOEmbed,
} from "@/registry/default/ui/tweet-card";

interface TweetProps extends Omit<TweetCardProps, "tweet"> {
  /** The id at the end of the post's URL. */
  id: string;
  /** Passed to `fetch`, e.g. `{ next: { revalidate: 3600 } }` to cache it in Next.js. */
  fetchOptions?: RequestInit;
}

function isOEmbed(value: unknown): value is TweetOEmbed {
  if (typeof value !== "object" || value === null) return false;
  const answer = value as Record<string, unknown>;
  return ["url", "author_name", "author_url", "html"].every(
    (key) => typeof answer[key] === "string"
  );
}

/** X's public oEmbed endpoint: less than the syndication API gives, but open to everyone. */
async function getOEmbed(id: string, fetchOptions?: RequestInit) {
  if (!/^\d{1,40}$/.test(id)) return undefined;
  const query = new URLSearchParams({
    url: `https://x.com/i/status/${id}`,
    omit_script: "1",
    dnt: "1",
  });
  const response = await fetch(`https://publish.x.com/oembed?${query}`, fetchOptions);
  if (!response.ok) return undefined;
  const answer: unknown = await response.json();
  return isOEmbed(answer) ? answer : undefined;
}

/**
 * A server component that fetches a post from X's syndication API while
 * the page renders and shows it with TweetCard: nothing is fetched in the
 * browser and no third-party script loads. Wrap it in `<Suspense>` with a
 * `TweetCardSkeleton` fallback to stream the rest of the page first. In
 * client components, use `ClientTweet` instead. When X refuses the request,
 * its oEmbed endpoint still gives the words, the author and the day; when
 * that fails too, a short note with a link to the post takes its place.
 *
 * @example
 * <Suspense fallback={<TweetCardSkeleton />}>
 *   <Tweet id="1628832338187636740" />
 * </Suspense>
 */
async function Tweet({ id, fetchOptions, ...props }: TweetProps) {
  const tweet = await getTweet(id, fetchOptions).catch(() => undefined);
  if (tweet) return <TweetCard tweet={tweet} {...props} />;

  const post = await getOEmbed(id, fetchOptions).catch(() => undefined);
  if (!post) return <TweetCardUnavailable tweetId={id} className={props.className} />;
  const { showDate, locale, className } = props;
  return (
    <TweetCardText
      post={post}
      tweetId={id}
      showDate={showDate}
      locale={locale}
      className={className}
    />
  );
}

export { Tweet, type TweetProps };
