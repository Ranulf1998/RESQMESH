export class Sidebar {
  render() {
    const html = `
            <div class="sidebar">
                <div class="sidebar-header">
                    <div class="sidebar-brand">
                        <img src="/assets/images/logo.png" alt="ResQMesh Logo" class="sidebar-logo">
                        <div class="sidebar-brand-text">
                            <h1>ResQMesh</h1>
                            <small>CDRRMO</small>
                        </div>
                    </div>
                </div>
                <nav class="sidebar-nav">
                    <a href="#" data-page="dashboard" class="active">
                        <i class="fas fa-tachometer-alt"></i> Dashboard
                    </a>
                    <a href="#" data-page="emergencies">
                        <i class="fas fa-exclamation-triangle"></i> Emergencies
                    </a>
                    <a href="#" data-page="assignments">
                        <i class="fas fa-tasks"></i> Assignments
                    </a>
                    <a href="#" data-page="rescue-team">
                        <i class="fas fa-users"></i> Rescue Team
                    </a>
                    <a href="#" data-page="nodes">
                        <i class="fas fa-network-wired"></i> Nodes
                    </a>
                    <a href="#" data-page="settings">
                        <i class="fas fa-cog"></i> Settings
                    </a>
                </nav>
            </div>
        `;

    document.getElementById("sidebar").innerHTML = html;

    // Add click handlers
    document.querySelectorAll(".sidebar-nav a").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();

        // Update active class
        document
          .querySelectorAll(".sidebar-nav a")
          .forEach((l) => l.classList.remove("active"));
        link.classList.add("active");

        const page = link.dataset.page;
        if (window.app) {
          window.app.loadPage(page);
        }
      });
    });
  }
}
