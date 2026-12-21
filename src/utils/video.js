const YT_ID = /^[A-Za-z0-9_-]{11}$/;

// শুধু YouTube ও Vimeo এর লিংক গ্রহণ করে। ফল: { provider, videoId } অথবা null
export const parseVideoUrl = (input) => {
  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol)) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    return YT_ID.test(parts[0] || "") ? { provider: "youtube", videoId: parts[0] } : null;
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    let id = null;
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(parts[0])) id = parts[1];
    return id && YT_ID.test(id) ? { provider: "youtube", videoId: id } : null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parts.find((p) => /^\d+$/.test(p));
    return id && id.length <= 12 ? { provider: "vimeo", videoId: id } : null;
  }

  return null;
};


// DB এর { provider, videoId } থেকে দেখানোর লিংক। id আগে থেকেই যাচাই করা, তাই নিরাপদ
export const videoOut = (v) => {
  if (!v?.videoId) return null;
  return v.provider === "youtube"
    ? {
        provider: "youtube",
        videoId: v.videoId,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${v.videoId}`,
      }
    : {
        provider: "vimeo",
        videoId: v.videoId,
        url: `https://vimeo.com/${v.videoId}`,
        embedUrl: `https://player.vimeo.com/video/${v.videoId}`,
      };
};