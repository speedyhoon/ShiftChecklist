package main

import (
	"fmt"
	"github.com/speedyhoon/brwsr"
	"github.com/speedyhoon/cnst/hdr"
	"log"
	"net/http"
)

func main() {
	fmt.Println("Starting Shift Checklist…")

	http.HandleFunc("/", fileServer)

	_ = brwsr.Open("http://localhost:9994/html/shiftTasks.html")
	err := http.ListenAndServe(":9994", nil)
	if err != nil {
		log.Println(err)
	}
}

func fileServer(w http.ResponseWriter, r *http.Request) {
	// Disable browser cache for easier development.
	w.Header().Set(hdr.CacheControl, "no-cache, no-store, must-revalidate")
	w.Header().Set(hdr.Expires, "0")

	http.FileServer(http.Dir(".")).ServeHTTP(w, r)
}
