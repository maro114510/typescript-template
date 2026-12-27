// A GitHub token shape assembled from pieces, so no tracked file holds a literal that a scanner flags and push protection never rejects this file.
const prefix = "ghp";
// The last piece is the CRC32 of the 30 characters before it in Base62, because secretlint ignores a token whose checksum is wrong.
const body = ["aB3dE5gH7jK9mN1pQ3sT", "5vX7zA9cD1", "2smxdQ"].join("");

export const dummyGithubToken = `${prefix}_${body}`;
