/* PrivNote frontend prototype.
   Authentication and note data are demo-only and are not persisted. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const landingView = $("landing-view");
  const authView = $("auth-view");
  const dashboardView = $("dashboard-view");
  const siteFooter = $("site-footer");
  const landingBottom = $("landing-bottom");

  const authForm = $("auth-form");
  const usernameInput = $("username");
  const confirmField = $("confirm-field");
  const confirmInput = $("confirm-password");
  const passwordInput = $("password");
  const authMessage = $("form-message");
  const authSwitch = $("auth-switch");
  const authTitle = $("auth-title");
  const authEyebrow = $("auth-eyebrow");
  const authDescription = $("auth-description");
  const authSubmit = $("auth-submit");
  const loginTab = $("login-tab");
  const registerTab = $("register-tab");
  const passwordHint = $("password-hint");

  const noteModal = $("note-modal");
  const noteForm = $("note-form");
  const noteTitle = $("note-title");
  const noteCategory = $("note-category");
  const noteContent = $("note-content");
  const editorMessage = $("editor-message");
  const noteGrid = $("note-grid");
  const emptyState = $("empty-state");
  const searchInput = $("search-notes");

  let authMode = "login";
  let currentUser = null;
  let activeFilter = "all";
  let editingNoteId = null;
  let nextNoteId = 4;

  const today = new Date();
  const formatDate = (date) => date.toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric"
  });
  $("today-date").textContent = today.toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric"
  }).toUpperCase();

  // Demo entries live only in memory; refreshing the page resets them.
  let notes = [];

  function showView(name) {
    landingView.hidden = name !== "landing";
    authView.hidden = name !== "auth";
    dashboardView.hidden = name !== "dashboard";
    siteFooter.hidden = name === "dashboard";
    landingBottom.hidden = name !== "landing";

    // Hide the navigation Sign in button while logged in.
    $("nav-signin").hidden = name === "dashboard";

    window.scrollTo({ top: 0, behavior: "smooth" });
  }


  function clearAuthMessage() {
    authMessage.textContent = "";
    authMessage.classList.remove("success");
  }

  function setAuthMode(mode) {
    authMode = mode;
    const isRegister = mode === "register";
    authEyebrow.textContent = isRegister ? "LET'S MAKE A LITTLE SPACE" : "WELCOME BACK";
    authTitle.textContent = isRegister ? "Let's get you settled" : "Come on in";
    authDescription.textContent = isRegister
      ? "Create an account for your own little corner."
      : "Your diary is right where you left it.";
    authSubmit.innerHTML = isRegister
      ? 'Create account <span aria-hidden="true">↗</span>'
      : 'Sign in <span aria-hidden="true">↗</span>';
    loginTab.classList.toggle("active", !isRegister);
    registerTab.classList.toggle("active", isRegister);
    loginTab.setAttribute("aria-pressed", String(!isRegister));
    registerTab.setAttribute("aria-pressed", String(isRegister));
    confirmField.hidden = !isRegister;
    confirmInput.disabled = !isRegister;
    confirmInput.required = isRegister;
    passwordInput.autocomplete = isRegister ? "new-password" : "current-password";
    passwordHint.textContent = isRegister ? "Use at least 8 characters." : "Welcome back to your space.";
    authSwitch.replaceChildren();
    const prefix = document.createTextNode(isRegister ? "Already have an account? " : "New around here? ");
    const switchButton = document.createElement("button");
    switchButton.type = "button";
    switchButton.textContent = isRegister ? "Sign in instead" : "Make a little space";
    switchButton.addEventListener("click", () => switchAuthMode(isRegister ? "login" : "register"));
    authSwitch.append(prefix, switchButton);
    clearAuthMessage();
  }

  function openAuth(mode) {
    authForm.reset();
    setAuthMode(mode);
    showView("auth");
    usernameInput.focus({ preventScroll: true });
  }

  function switchAuthMode(mode) {
    authForm.reset();
    setAuthMode(mode);
  }


  async function showDashboard() {
    showView("dashboard");

    $("welcome-name").textContent = currentUser;

    noteGrid.replaceChildren();
    emptyState.hidden = true;
    noteGrid.hidden = false;

    try {

      const response = await fetch("/api/notes", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });


      if (response.status === 401) {
        currentUser = null;
        showView("landing");
        return;
      }

      if (!response.ok) {
        throw new Error("Could not load your saved notes.");
      }

      const data = await response.json();


      notes = (Array.isArray(data.notes) ? data.notes : []).map((note) => ({
        id: note.id,
        title: note.title,
        content: note.content,
        category: note.category,
        favorite: Boolean(note.is_favorite),
        date: new Date(note.updated_at || note.created_at),
        color: note.color || "yellow"

      }));

      renderNotes();
    } catch (error) {
      console.error("Loading notes failed:", error);
      noteGrid.hidden = true;
      emptyState.hidden = false;
      safeText(
        emptyState,
        "Your notes couldn't be loaded. Please refresh and try again."
      );
    }
  }


  function safeText(element, value) {
    element.textContent = value;
  }

  function renderNotes() {
    const query = searchInput.value.trim().toLowerCase();
    const visibleNotes = notes.filter((note) => {
      const matchesFilter = activeFilter === "all"
        || (activeFilter === "favorites" && note.favorite)
        || note.category === activeFilter;
      const matchesQuery = !query
        || note.title.toLowerCase().includes(query)
        || note.content.toLowerCase().includes(query)
        || note.category.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });

    $("all-count").textContent = String(notes.length);
    noteGrid.replaceChildren();

    visibleNotes.forEach((note, index) => {
      const card = document.createElement("article");
      card.className = `note-card ${note.color || "yellow"}`;
      card.style.setProperty("--tilt", `${(index % 3 - 1) * 0.7}deg`);

      const top = document.createElement("div");
      top.className = "note-card-top";
      const category = document.createElement("span");
      category.className = "note-category";
      safeText(category, note.category);
      const favorite = document.createElement("button");
      favorite.className = `note-favorite${note.favorite ? " is-favorite" : ""}`;
      favorite.type = "button";
      favorite.setAttribute("aria-label", note.favorite ? "Remove from favorites" : "Add to favorites");
      favorite.setAttribute("aria-pressed", String(note.favorite));
      favorite.textContent = note.favorite ? "♥" : "♡";

      favorite.addEventListener("click", async () => {
        const newFavoriteStatus = !note.favorite;

        favorite.disabled = true;

        try {
          const response = await fetch(`/api/notes/${note.id}`, {
            method: "PATCH",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              is_favorite: newFavoriteStatus
            })
          });

          const data = await response.json().catch(() => ({}));

          if (response.status === 401) {
            currentUser = null;
            showView("landing");
            return;
          }

          if (!response.ok) {
            throw new Error(
              data.error || "Could not update favorite status."
            );
          }

          note.favorite = newFavoriteStatus;
          renderNotes();
        } catch (error) {
          console.error("Updating favorite failed:", error);
          window.alert(
            error.message || "Could not update favorite. Please try again."
          );
        } finally {
          favorite.disabled = false;
        }
      });

      top.append(category, favorite);

      const title = document.createElement("h3");
      safeText(title, note.title);
      const content = document.createElement("p");
      safeText(content, note.content);
      const bottom = document.createElement("div");
      bottom.className = "note-card-bottom";
      const date = document.createElement("span");
      safeText(date, formatDate(note.date));
      const actions = document.createElement("div");
      actions.className = "note-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Edit";
      edit.addEventListener("click", () => openEditor(note.id));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";

      remove.addEventListener("click", async () => {
        if (!window.confirm("Are you sure you want to delete this note?")) {
          return;
        }

        remove.disabled = true;

        try {
          const response = await fetch(`/api/notes/${note.id}`, {
            method: "DELETE",
            credentials: "same-origin"
          });

          const data = await response.json().catch(() => ({}));

          if (response.status === 401) {
            currentUser = null;
            showView("landing");
            return;
          }

          if (!response.ok) {
            throw new Error(data.error || "Could not delete this note.");
          }

          notes = notes.filter((item) => item.id !== note.id);
          renderNotes();
        } catch (error) {
          console.error("Deleting note failed:", error);
          window.alert(error.message || "Could not delete this note. Please try again.");
        } finally {
          remove.disabled = false;
        }
      });


      actions.append(edit, remove);
      bottom.append(date, actions);
      card.append(top, title, content, bottom);
      noteGrid.append(card);
    });

    emptyState.hidden = visibleNotes.length !== 0;
    noteGrid.hidden = visibleNotes.length === 0;
    $("entries-label").textContent = activeFilter === "favorites"
      ? "YOUR FAVORITE ENTRIES"
      : activeFilter === "all" ? "YOUR RECENT ENTRIES" : `${activeFilter.toUpperCase()} ENTRIES`;
    document.querySelectorAll(".side-link").forEach((button) => {
      button.classList.toggle("active", button.dataset.filter === activeFilter);
    });
  }

  function openEditor(noteId = null) {
    editingNoteId = noteId;
    editorMessage.textContent = "";
    noteForm.reset();
    if (noteId !== null) {
      const note = notes.find((item) => item.id === noteId);
      if (!note) return;
      noteTitle.value = note.title;
      noteCategory.value = note.category;
      noteContent.value = note.content;
      $("editor-title").textContent = "Edit diary entry";
    } else {
      $("editor-title").textContent = "Write a diary entry";
    }
    noteModal.hidden = false;
    document.body.style.overflow = "hidden";
    noteTitle.focus();
  }

  function closeEditor() {
    noteModal.hidden = true;
    document.body.style.overflow = "";
    editingNoteId = null;
  }

  $("get-started").addEventListener("click", () => openAuth("register"));
  $("nav-signin").addEventListener("click", () => openAuth("login"));

  $("brand-home").addEventListener("click", (event) => {
    event.preventDefault();

    if (currentUser) {
      showDashboard();
    } else {
      showView("landing");
    }
  });

  $("back-home").addEventListener("click", () => showView("landing"));
  loginTab.addEventListener("click", () => switchAuthMode("login"));
  registerTab.addEventListener("click", () => switchAuthMode("register"));
  $("dashboard-brand").addEventListener("click", (event) => {
    event.preventDefault();
    showDashboard();
  });

  $("logout-button").addEventListener("click", async () => {
    try {
      await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin"
      });
    } catch (error) {
      console.error("Logout error:", error);
    }

    currentUser = null;
    searchInput.value = "";
    activeFilter = "all";
    showView("landing");
  });



  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      authMessage.textContent =
        "Please fill in your username and password.";
      return;
    }

    if (authMode === "register") {
      if (username.length < 3) {
        authMessage.textContent =
          "Choose a username with at least 3 characters.";
        return;
      }

      if (password.length < 8 || password.length > 128) {
        authMessage.textContent =
          "Please use a password between 8 and 128 characters.";
        return;
      }

      if (password !== confirmInput.value) {
        authMessage.textContent =
          "Those passwords don't match yet.";
        return;
      }
    }

    authSubmit.disabled = true;
    authMessage.textContent = "Please wait...";

    try {
      const endpoint =
        authMode === "register" ? "/api/register" : "/api/login";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        authMessage.textContent =
          data.error || "Authentication failed. Please try again.";
        return;
      }

      if (!data.user || !data.user.username) {
        authMessage.textContent =
          "The server response was unexpected. Please try again.";
        return;
      }

      currentUser = data.user.username;
      authMessage.textContent =
        authMode === "register"
          ? "Account created successfully!"
          : "Signed in successfully!";
      authMessage.classList.add("success");

      showDashboard();
    } catch (error) {
      console.error("Authentication error:", error);
      authMessage.textContent =
        "Could not connect to the server. Please try again.";
    } finally {
      authSubmit.disabled = false;
    }
  });




  document.querySelectorAll(".side-link").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      renderNotes();
    });
  });
  searchInput.addEventListener("input", renderNotes);
  $("new-note-button").addEventListener("click", () => openEditor());
  $("empty-new-note").addEventListener("click", () => openEditor());
  $("close-editor").addEventListener("click", closeEditor);
  $("cancel-editor").addEventListener("click", closeEditor);
  noteModal.addEventListener("click", (event) => {
    if (event.target === noteModal) closeEditor();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !noteModal.hidden) closeEditor();
  });



  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = noteTitle.value.trim();
    const content = noteContent.value.trim();
    const category = noteCategory.value;

    if (!title || !content) {
      editorMessage.textContent =
        "Add a title and a few words before keeping this page.";
      return;
    }

    const isEditing = editingNoteId !== null;
    const existing = isEditing
      ? notes.find((item) => item.id ===
        editingNoteId)
      : null;

    if (isEditing && !existing) {
      editorMessage.textContent =
        "This note could not be found. Please refresh and try again.";
      return;
    }

    const url = isEditing
      ? `/api/notes/${editingNoteId}`
      : "/api/notes";

    const method = isEditing ? "PUT" : "POST";

    const saveButton = noteForm.querySelector(
      'button[type="submit"]'
    );

    const colors = [
      "yellow", "lilac", "blue", "peach", "green", "pink"
    ];

    const noteColor = isEditing
      ? existing.color
      : colors[notes.length % colors.length];

    if (saveButton) saveButton.disabled = true;
    editorMessage.textContent = "Saving your note...";

    try {
      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title,
          content,
          category,
          ...(isEditing ? {} : { color: noteColor })
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        currentUser = null;
        showView("landing");
        editorMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error || "Your note could not be saved."
        );
      }

      const colors = [
        "yellow", "lilac", "blue", "peach", "green", "pink"
      ];

      if (isEditing) {
        existing.title = title;
        existing.content = content;
        existing.category = category;
        existing.date = new Date();
      } else {
        notes.unshift({
          id: data.id,
          title,
          content,
          category,
          favorite: false,
          date: new Date(),
          color: noteColor
        });
      }

      closeEditor();
      renderNotes();
    } catch (error) {
      console.error("Saving note failed:", error);
      editorMessage.textContent =
        error.message || "Could not save your note. Please try again.";
    } finally {
      if (saveButton) saveButton.disabled = false;
    }
  });


  // Initialize the login form.
  setAuthMode("login");

  // Restore the session when the page loads.
  async function restoreSession() {
    try {
      const response = await fetch("/api/session", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      if (!response.ok) {
        currentUser = null;
        showView("landing");
        return;
      }

      const data = await response.json();

      if (data.user && data.user.username) {
        currentUser = data.user.username;
        showDashboard();
      } else {
        currentUser = null;
        showView("landing");
      }
    } catch (error) {
      console.error("Session restoration error:", error);
      currentUser = null;
      showView("landing");
    }
  }

  restoreSession();

})();
