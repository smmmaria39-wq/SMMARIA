// Central registry of Social Tools
export const socialToolsRegistry = [
    { id: "username-checker", name: "Username Checker", description: "Check username availability using supported sources.", category: "universal", icon: "at-sign" },
    { id: "engagement-calculator", name: "Engagement Calculator", description: "Calculate social post engagement rates.", category: "instagram", icon: "calculator" },
    { id: "hashtag-generator", name: "Hashtag Generator", description: "Generate relevant content hashtags.", category: "instagram", icon: "hash" },
    { id: "caption-generator", name: "Caption Generator", description: "Create social media captions.", category: "universal", icon: "message-square" },
    { id: "bio-generator", name: "Bio Generator", description: "Create social profile bios.", category: "universal", icon: "user-round" },
    { id: "youtube-tag-generator", name: "YouTube Tag Generator", description: "Generate suggested video tags.", category: "youtube", icon: "tags" },
    { id: "youtube-thumbnail-preview", name: "YouTube Thumbnail Preview", description: "Preview a YouTube thumbnail.", category: "youtube", icon: "image" },
    { id: "tiktok-earnings-estimator", name: "TikTok Earnings Estimator", description: "Estimate potential earnings using your assumptions.", category: "tiktok", icon: "chart-no-axes-combined" },
    { id: "instagram-bio-formatter", name: "Instagram Bio Formatter", description: "Format Instagram bio text.", category: "instagram", icon: "align-left" },
    { id: "whatsapp-link-generator", name: "WhatsApp Link Generator", description: "Create a WhatsApp chat link.", category: "whatsapp", icon: "message-circle" },
    { id: "social-image-resizer", name: "Social Image Resizer", description: "Prepare images for social media dimensions.", category: "universal", icon: "crop" },
    { id: "content-calendar", name: "Content Calendar", description: "Plan and organize publishing schedules.", category: "universal", icon: "calendar-days" },
    { id: "social-qr-generator", name: "Social Media QR Generator", description: "Create QR codes for social links.", category: "universal", icon: "qr-code" },
    { id: "ai-content-assistant", name: "AI Content Assistant", description: "Assist with content ideas and drafts.", category: "universal", icon: "sparkles" }
];

export const getAllSocialTools = () => [...socialToolsRegistry];
export const getSocialTool = id => socialToolsRegistry.find(tool => tool.id === id) || null;
export const getSocialToolsByCategory = category =>
    socialToolsRegistry.filter(tool => tool.category === category);
