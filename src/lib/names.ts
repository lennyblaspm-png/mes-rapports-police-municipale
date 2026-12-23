/**
 * Les pseudos de serveur suivent souvent un format imposé : « 1093217 | Marine
 * Dupont », « [BST] Marine Dupont ». On garde le morceau qui ressemble à un nom.
 */
export function personName(nickname: string): string {
  const parts = nickname
    .split(/[|•·/[\](){}]|\s[-–—]\s/)
    .map((part) => part.trim())
    .filter((part) => /\p{L}{2}/u.test(part) && !/\d/.test(part));
  const longest = parts.sort((a, b) => b.length - a.length)[0];
  return longest ?? nickname.trim();
}

export function initialsOf(nickname: string): string {
  return personName(nickname)
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}
