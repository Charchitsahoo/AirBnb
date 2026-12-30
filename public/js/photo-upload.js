// Sends a request in the background and reports the progress, which fetch() can't do.
// Gives back the server's JSON answer, or fails with a message that can be shown.
export function send(method, url, body, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.responseType = "json";
    request.setRequestHeader("Accept", "application/json");
    request.setRequestHeader("X-CSRF-Token", document.querySelector("input[name=_csrf]").value);

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    request.addEventListener("load", () => {
      const answer = request.response;
      if (request.status >= 200 && request.status < 300) return resolve(answer);
      const parts = answer ? [answer.error, ...(answer.details || [])] : [];
      reject(new Error(parts.join(" ") || "Something went wrong. Please try again."));
    });
    request.addEventListener("error", () => {
      reject(new Error("The connection was lost. Check your internet and try again."));
    });
    request.send(body);
  });
}
