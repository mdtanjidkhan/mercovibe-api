// Search এ ব্যবহারকারীর লেখা চিহ্ন যেন regex হিসেবে না চলে
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");