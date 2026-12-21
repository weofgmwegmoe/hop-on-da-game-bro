// Shared with semantic/search.py. Keep one portable regex literal per line.
export const adultTag=/^(?:adult(?:s?(?: only| content)?)?|mature(?: content)?|nsfw|sexual content|sex|(?:partial )?nudity|hentai|erotica?|porn(?:ography)?|18\+)$/i
export const softwareTag=/^(?:software|utilities|software training|video production|audio production|photo editing|design & illustration|animation & modeling|web publishing|game development)$/i
export const adultTitle=/\b(?:hentai|nsfw|porn|sex simulator)\b/i
export const softwareTitle=/\b(?:movie studio|video edit(?:or|ing)|screen recorder)\b/i

export function contentAllowed(title,tags,{adult=false,software=false}={}){
 return (adult||!(adultTitle.test(title)||tags.some(t=>adultTag.test(t))))&&
  (software||!(softwareTitle.test(title)||tags.some(t=>softwareTag.test(t))))
}
