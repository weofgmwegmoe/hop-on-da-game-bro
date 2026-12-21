// Imported by the browser and the read-only semantic eligibility bridge.
export const adultTag=/^(?:adult(?:s?(?: only| content)?)?|mature(?: content)?|nsfw|sexual content|sex|(?:partial )?nudity|hentai|erotica?|porn(?:ography)?|18\+)$/i
export const softwareTag=/^(?:software|utilities|software training|video production|audio production|photo editing|design & illustration|animation & modeling|web publishing|game development)$/i
export const adultTitle=/\b(?:hentai|nsfw|porn|sex simulator)\b/i
export const softwareTitle=/\b(?:movie studio|video edit(?:or|ing)|screen recorder)\b/i

export function contentAllowed(title,tags,{adult=false,software=false}={}){
 return (adult||!(adultTitle.test(title)||tags.some(t=>adultTag.test(t))))&&
  (software||!(softwareTitle.test(title)||tags.some(t=>softwareTag.test(t))))
}

export const adultRequest=/\b(?:18\s*\+|adults?\b|mature\b|nsfw\b|explicit\b|sexual\b|sex\b|nudity\b|porn(?:ography|ographic)?\b|hentai\b|erotic(?:a)?\b|uncensored\b)/i
