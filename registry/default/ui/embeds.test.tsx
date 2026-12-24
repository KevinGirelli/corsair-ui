import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import type { Tweet } from "react-tweet/api";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getSpotifyTrack } from "@/registry/default/lib/spotify-track";
import { LineChart } from "@/registry/default/ui/line-chart";
import { QRCode } from "@/registry/default/ui/qr-code";
import { SpotifyCard } from "@/registry/default/ui/spotify-card";
import { Tweet as ServerTweet } from "@/registry/default/ui/tweet";
import { ClientTweet, TweetCard, TweetCardUnavailable } from "@/registry/default/ui/tweet-card";
import { installIntersectionObserver, installMatchMedia } from "@/test-utils/browser";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LineChart", () => {
  const data = [12, 18, 15, 24];
  const labels = ["Mon", "Tue", "Wed", "Thu"];

  it("is a slider over the points, starting at the last one", () => {
    render(<LineChart name="Knots" data={data} labels={labels} />);
    const slider = screen.getByRole("slider", { name: "Knots" });
    expect(slider.getAttribute("aria-valuemax")).toBe("4");
    expect(slider.getAttribute("aria-valuenow")).toBe("4");
    expect(slider.getAttribute("aria-valuetext")).toBe("Thu: 24");
  });

  it("moves with the arrow keys, Home and End", () => {
    const onIndexChange = vi.fn();
    render(<LineChart name="Knots" data={data} labels={labels} onIndexChange={onIndexChange} />);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider.getAttribute("aria-valuetext")).toBe("Wed: 15");
    fireEvent.keyDown(slider, { key: "Home" });
    expect(slider.getAttribute("aria-valuetext")).toBe("Mon: 12");
    fireEvent.keyDown(slider, { key: "End" });
    expect(onIndexChange).toHaveBeenLastCalledWith(3);
  });

  it("snaps the cursor to the point nearest the pointer", () => {
    render(<LineChart name="Knots" data={data} labels={labels} />);
    const slider = screen.getByRole("slider");
    vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 100));
    fireEvent.pointerMove(slider, { clientX: 110 });
    expect(slider.getAttribute("aria-valuenow")).toBe("2");
  });

  it("formats numbers the same way on the server and in the browser", () => {
    const html = renderToString(
      <LineChart data={[1200, 3400]} numberFormat={{ style: "currency", currency: "USD" }} />
    );
    expect(html).toContain("$3,400.00");
  });

  it("labels the axis at an even step that ends on the latest point", () => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    const year = [...months, "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const axis = () =>
      [...document.querySelectorAll("[data-slot=line-chart-axis] span")].map(
        (label) => label.textContent
      );
    const { rerender } = render(<LineChart data={year.map((_, index) => index)} labels={year} />);
    expect(axis()).toEqual(["Feb", "Apr", "Jun", "Aug", "Oct", "Dec"]);
    rerender(<LineChart data={year.map((_, index) => index)} labels={year} tickCount={4} />);
    expect(axis()).toEqual(["Mar", "Jun", "Sep", "Dec"]);
    rerender(<LineChart data={[1, 2, 3, 4, 5, 6]} labels={months} />);
    expect(axis()).toEqual(months);
  });
});

describe("QRCode", () => {
  it("renders on the server as a named image with dot modules", () => {
    const html = renderToString(<QRCode value="https://github.com/KevinGirelli/corsair-ui" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="QR code: https://github.com/KevinGirelli/corsair-ui"');
    expect(html).toContain("<circle");
  });

  it("draws square modules in square mode and gives up on data that cannot fit", () => {
    const { container, rerender } = render(<QRCode value="corsair" variant="squares" />);
    expect(container.querySelector("circle")).toBeNull();
    expect(container.querySelector("svg")?.getAttribute("shape-rendering")).toBe("crispEdges");
    rerender(<QRCode value={"x".repeat(5000)} errorCorrection="H" />);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("draws no mask by default", () => {
    const html = renderToString(<QRCode value="corsair" />);
    expect(html).not.toContain("<mask");
    expect(html).not.toContain("animate-qr-code-reveal");
  });

  it("masks only the modules with a growing circle when reveal is set", () => {
    const { container } = render(
      <>
        <QRCode value="corsair" reveal="load" revealDuration={1200} />
        <QRCode value="corsair" reveal="load" />
      </>
    );
    const [first, second] = [...container.querySelectorAll("svg")];
    const mask = first!.querySelector("mask")!;
    const id = mask.getAttribute("id")!;
    expect(id).toMatch(/^[\w-]+$/);
    expect(second!.querySelector("mask")!.getAttribute("id")).not.toBe(id);
    expect(first!.querySelector(`[mask="url(#${id})"]`)?.querySelector("path")).not.toBeNull();
    // The background rect sits outside the mask, so the quiet zone always shows.
    expect(first!.firstElementChild?.tagName.toLowerCase()).toBe("rect");
    expect(first!.firstElementChild?.closest("[mask]")).toBeNull();
    const shape = mask.querySelector<SVGCircleElement>("[data-slot=qr-code-reveal-shape]")!;
    expect(shape.getAttribute("class")).toContain("motion-safe:animate-qr-code-reveal");
    expect(shape.style.animationDuration).toBe("1200ms");
    expect(shape.style.animationPlayState).toBe("");
  });

  it("keeps the full mask in server HTML for in-view, then arms and plays it", async () => {
    const io = installIntersectionObserver();
    const html = renderToString(<QRCode value="corsair" reveal="in-view" />);
    expect(html).toContain("<mask");
    expect(html).not.toContain("animate-qr-code-reveal");
    expect(html).not.toContain("paused");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    await act(async () => {
      hydrateRoot(container, <QRCode value="corsair" reveal="in-view" />);
    });
    const group = container.querySelector("[data-slot=qr-code-reveal]")!;
    const shape = container.querySelector<SVGCircleElement>("[data-slot=qr-code-reveal-shape]")!;
    expect(group.getAttribute("data-state")).toBe("static");
    act(() => io.intersect(group, false));
    expect(group.getAttribute("data-state")).toBe("armed");
    expect(shape.style.animationPlayState).toBe("paused");
    act(() => io.intersect(group, true));
    expect(group.getAttribute("data-state")).toBe("play");
    expect(shape.style.animationPlayState).toBe("");
    container.remove();
  });

  it("leaves reduced motion to motion-safe, so the code shows complete", () => {
    installMatchMedia(["(prefers-reduced-motion: reduce)"]);
    const { container } = render(<QRCode value="corsair" reveal="load" />);
    const shape = container.querySelector("[data-slot=qr-code-reveal-shape]")!;
    expect(shape.getAttribute("class")).not.toMatch(/(^|\s)animate-qr-code-reveal/);
    expect(shape.getAttribute("class")).toContain("motion-safe:animate-qr-code-reveal");
    expect(Number(shape.getAttribute("r"))).toBeGreaterThanOrEqual(
      Number(shape.getAttribute("cx")) * Math.SQRT2 - 1e-9
    );
  });
});

function makeTweet(text: string, extra: Partial<Tweet> = {}): Tweet {
  return {
    __typename: "Tweet",
    lang: "en",
    created_at: "2026-09-01T12:30:00.000Z",
    display_text_range: [0, Array.from(text).length],
    entities: { hashtags: [], urls: [], user_mentions: [], symbols: [] },
    id_str: "1",
    text,
    user: {
      id_str: "7",
      name: "Anne Bonny",
      profile_image_url_https: "https://pbs.twimg.com/profile_images/anne.jpg",
      profile_image_shape: "Circle",
      screen_name: "anne",
      verified: false,
      is_blue_verified: true,
    },
    edit_control: {
      edit_tweet_ids: ["1"],
      editable_until_msecs: "0",
      is_edit_eligible: false,
      edits_remaining: "0",
    },
    isEdited: false,
    isStaleEdit: false,
    favorite_count: 1530,
    conversation_count: 3,
    news_action_type: "conversation",
    ...extra,
  } as Tweet;
}

describe("TweetCard", () => {
  it("renders the post in the theme, with links for entities", () => {
    const text = "Fair winds &amp; seas #sail";
    render(
      <TweetCard
        tweet={makeTweet(text, {
          entities: {
            hashtags: [{ indices: [22, 27], text: "sail" }],
            urls: [],
            user_mentions: [],
            symbols: [],
          },
        })}
      />
    );
    const post = screen.getByRole("article", { name: "Post by Anne Bonny" });
    expect(post.textContent).toContain("Fair winds & seas");
    expect(screen.getByRole("link", { name: "#sail" }).getAttribute("href")).toContain(
      "hashtag/sail"
    );
    expect(screen.getByLabelText("Verified")).toBeTruthy();
    expect(post.querySelector("time")?.textContent).toBe("Sep 1, 2026, 12:30 PM");
    expect(post.textContent).toContain("1.5K");
  });

  it("decodes the text as text, never as markup", () => {
    const { container } = render(
      <TweetCard tweet={makeTweet("&lt;img src=x onerror=alert(1)&gt; ahoy")} />
    );
    expect(container.querySelector("img[src=x]")).toBeNull();
    expect(container.textContent).toContain("<img src=x onerror=alert(1)> ahoy");
  });
});

describe("Tweet", () => {
  const answer = (status: number, body: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(body, { status }))
    );

  it("draws the post X returns", async () => {
    answer(200, makeTweet("Fair winds"));
    render(await ServerTweet({ id: "1" }));
    expect(screen.getByRole("article", { name: "Post by Anne Bonny" })).toBeTruthy();
  });

  it("links to the post when X refuses the request", async () => {
    answer(403, { error: "Forbidden." });
    const { container } = render(await ServerTweet({ id: "1683920951807971329" }));
    expect(container.textContent).toBe("This post is unavailable. Look for it on X");
    expect(screen.getByRole("link", { name: "Look for it on X" }).getAttribute("href")).toBe(
      "https://x.com/i/status/1683920951807971329"
    );
  });

  describe("when only oEmbed answers", () => {
    const id = "1683920951807971329";
    const oEmbed = (text: string, extra: Record<string, unknown> = {}) => ({
      url: `https://x.com/vercel/status/${id}`,
      author_name: "Vercel",
      author_url: "https://x.com/vercel",
      html: `<blockquote class="twitter-tweet"><p lang="en" dir="ltr">${text}</p>&mdash; Vercel (@vercel) <a href="https://x.com/vercel/status/${id}?ref_src=twsrc">July 25, 2023</a></blockquote>\n`,
      ...extra,
    });
    const refuse = (reply: () => Response) => {
      const fetcher = vi.fn(async (url: string | URL, _init?: RequestInit) =>
        String(url).startsWith("https://publish.x.com/oembed?")
          ? reply()
          : Response.json({ error: "Forbidden." }, { status: 403 })
      );
      vi.stubGlobal("fetch", fetcher);
      return fetcher;
    };
    const unavailable = "This post is unavailable. Look for it on X";

    it("shows the words, the author, the day and the link", async () => {
      const fetcher = refuse(() =>
        Response.json(
          oEmbed(
            'Introducing `react-tweet`:<br><br>◆ No &lt;iframe&gt;<a href="https://t.co/CMH9">https://t.co/CMH9</a>'
          )
        )
      );
      const fetchOptions: RequestInit = { cache: "force-cache" };
      render(await ServerTweet({ id, fetchOptions }));

      const post = screen.getByRole("article", { name: "Post by Vercel" });
      expect(post.querySelector("p")?.textContent).toBe(
        "Introducing `react-tweet`:\n\n◆ No <iframe> https://t.co/CMH9"
      );
      expect(post.textContent).toContain("@vercel");
      const time = post.querySelector("time");
      expect(time?.textContent).toBe("Jul 25, 2023");
      expect(time?.getAttribute("datetime")).toBe("2023-07-25");
      expect(screen.getByRole("link", { name: "View on X" }).getAttribute("href")).toBe(
        `https://x.com/vercel/status/${id}`
      );

      const [url, init] = fetcher.mock.lastCall ?? [];
      expect(new URL(String(url)).searchParams.get("url")).toBe(`https://x.com/i/status/${id}`);
      expect(init?.cache).toBe("force-cache");
    });

    it("keeps the attributes of the card and drops the options it has no use for", async () => {
      refuse(() => Response.json(oEmbed("Ahoy")));
      const extra = { style: { maxWidth: 320 }, "data-testid": "post", "aria-describedby": "note" };
      render(
        await ServerTweet({ id, showLikes: true, showCopyLink: true, timeZone: "UTC", ...extra })
      );
      const post = screen.getByTestId("post");
      expect(post.getAttribute("style")).toBe("max-width: 320px;");
      expect(post.getAttributeNames().sort()).toEqual([
        "aria-describedby",
        "aria-label",
        "class",
        "data-slot",
        "data-testid",
        "style",
      ]);
    });

    it.each(["the time limit", "the caller"])("stops waiting for X at %s", async (who) => {
      const limit = new AbortController();
      const caller = new AbortController();
      const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(limit.signal);
      vi.stubGlobal(
        "fetch",
        vi.fn((url: string | URL, init?: RequestInit) =>
          String(url).startsWith("https://publish.x.com/")
            ? new Promise((_, reject) => {
                init?.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
                (who === "the caller" ? caller : limit).abort();
              })
            : Promise.resolve(Response.json({}, { status: 403 }))
        )
      );
      const { container } = render(
        await ServerTweet({ id, fetchOptions: { signal: caller.signal } })
      );
      expect(container.textContent).toBe(unavailable);
      expect(timeout).toHaveBeenCalledWith(5000);
      timeout.mockRestore();
    });

    it("never puts X's markup on the page", async () => {
      refuse(() =>
        Response.json(
          oEmbed(
            '<img src=x onerror="alert(1)">&lt;img src=x onerror=alert(2)&gt; ahoy<script>1</script><scr<script>ipt>',
            { author_name: "<b>Anne</b>" }
          )
        )
      );
      const { container } = render(await ServerTweet({ id }));
      expect(container.querySelector("img, script, b, blockquote")).toBeNull();
      expect(container.querySelector("p")?.textContent).toBe(
        "<img src=x onerror=alert(2)> ahoy1ipt>"
      );
      expect(container.textContent).toContain("<b>Anne</b>");
    });

    it.each(["https://evil.example/post", "javascript:alert(1)", "https://x.com.evil.example/a"])(
      "does not link to %s",
      async (url) => {
        refuse(() => Response.json(oEmbed("Ahoy", { url })));
        const { container } = render(await ServerTweet({ id }));
        expect(container.textContent).toBe(unavailable);
      }
    );

    it.each<[string, () => Response]>([
      ["a missing post", () => new Response("<!DOCTYPE html>", { status: 404 })],
      ["a page instead of JSON", () => new Response("<!DOCTYPE html>")],
      ["fields of another type", () => Response.json(oEmbed("Ahoy", { html: null }))],
      ["markup without the post", () => Response.json(oEmbed("Ahoy", { html: "<a>Posts</a>" }))],
      ["null", () => Response.json(null)],
    ])("links to the post after %s", async (_, reply) => {
      refuse(reply);
      const { container } = render(await ServerTweet({ id }));
      expect(container.textContent).toBe(unavailable);
      expect(screen.getByRole("link").getAttribute("href")).toBe(`https://x.com/i/status/${id}`);
    });

    it("leaves the day out when it cannot be read or is not wanted", async () => {
      refuse(() => Response.json(oEmbed("Ahoy")));
      const { container, unmount } = render(await ServerTweet({ id, showDate: false }));
      expect(container.querySelector("time")).toBeNull();
      unmount();

      const post = oEmbed("Ahoy");
      refuse(() => Response.json({ ...post, html: post.html.replace("July 25, 2023", "soon") }));
      const { container: undated } = render(await ServerTweet({ id }));
      expect(undated.querySelector("p")?.textContent).toBe("Ahoy");
      expect(undated.querySelector("time")).toBeNull();
    });

    it("does not ask about something that is not an id", async () => {
      const fetcher = refuse(() => Response.json(oEmbed("Ahoy")));
      render(await ServerTweet({ id: "20&url=x" }));
      expect(fetcher).not.toHaveBeenCalled();
    });
  });

  it("links to a post that arrives without what the card needs", async () => {
    answer(200, { id_str: "123", text: "Ahoy" });
    render(await ServerTweet({ id: "123" }));
    expect(screen.getByRole("link", { name: "Look for it on X" }).getAttribute("href")).toBe(
      "https://x.com/i/status/123"
    );
  });

  it("links to the post from the browser too, without asking X", async () => {
    answer(403, { error: "Forbidden." });
    render(<ClientTweet id="456" />);
    expect(screen.getByRole("status", { name: "Loading post" })).toBeTruthy();
    const link = await screen.findByRole("link", { name: "Look for it on X" });
    expect(link.getAttribute("href")).toBe("https://x.com/i/status/456");
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      "https://react-tweet.vercel.app/api/tweet/456",
    ]);
  });

  it("has nowhere to link without an id", () => {
    render(<TweetCardUnavailable />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("SpotifyCard", () => {
  const track = {
    title: "Sea Shanty",
    artist: "The Crew",
    image: "https://i.scdn.co/image/cover",
    link: "https://open.spotify.com/track/abc",
    audio: "https://p.scdn.co/mp3-preview/abc",
  };

  class FakeAudio extends EventTarget {
    paused = true;
    volume = 1;
    currentTime = 0;
    duration = 30;
    src: string;
    constructor(src: string) {
      super();
      this.src = src;
    }
    play() {
      this.paused = false;
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    }
    pause() {
      if (this.paused) return;
      this.paused = true;
      this.dispatchEvent(new Event("pause"));
    }
  }

  it("plays the preview from the cover, one card at a time", async () => {
    vi.stubGlobal("Audio", FakeAudio);
    render(
      <>
        <SpotifyCard track={track} />
        <SpotifyCard track={{ ...track, title: "Second Shanty" }} />
      </>
    );
    const first = screen.getByRole("button", { name: "Play preview of Sea Shanty" });
    const second = screen.getByRole("button", { name: "Play preview of Second Shanty" });
    fireEvent.click(first);
    await waitFor(() => expect(first.getAttribute("aria-pressed")).toBe("true"));
    fireEvent.click(second);
    await waitFor(() => expect(second.getAttribute("aria-pressed")).toBe("true"));
    expect(first.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByRole("link", { name: "Open in Spotify" })[0]?.getAttribute("href")).toBe(
      track.link
    );
  });

  it("shows the cover without a button when there is no preview", () => {
    render(<SpotifyCard track={{ ...track, audio: undefined }} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("article", { name: "Sea Shanty by The Crew" })).toBeTruthy();
  });
});

describe("getSpotifyTrack", () => {
  it("refuses links that are not on open.spotify.com, before fetching anything", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(getSpotifyTrack("https://example.com/track/abc")).rejects.toThrow(
      "Not an open.spotify.com link"
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
