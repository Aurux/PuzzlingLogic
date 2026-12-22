import styled from "styled-components";
import GithubLogo from "/src/assets/github.svg";

interface Props {
  onChangeContent: (page: string) => void;
}

const Logo = styled.img`
  user-drag: none;
  -webkit-user-drag: none;
  user-select: none;
  -moz-user-select: none;
  -webkit-user-select: none;
  -ms-user-select: none;
`;

const NavBar = ({ onChangeContent }: Props) => {
  // On narrow screens the links sit in a collapsed menu; close it after a
  // link is chosen so it doesn't stay open over the page.
  const go = (page: string) => {
    onChangeContent(page);
    const menu = document.getElementById("navbarSupportedContent");
    if (menu?.classList.contains("show")) {
      document.querySelector<HTMLElement>(".navbar-toggler")?.click();
    }
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark fixed-top bg-dark">
      <div className="container-fluid">
        <a
          className="navbar-brand"
          href="#Home"
          onClick={() => go("Home")}
        >
          Puzzling Logic
        </a>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarSupportedContent"
          aria-controls="navbarSupportedContent"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navbarSupportedContent">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <a
                className="nav-link"
                aria-current="page"
                href="#Home"
                onClick={() => go("Home")}
              >
                Home
              </a>
            </li>
            <li className="nav-item">
              <a
                className="nav-link"
                href="#Play"
                onClick={() => go("Play")}
                title="Play in the circuit sandbox"
              >
                Play
              </a>
            </li>
            <li className="nav-item">
              <a
                className="nav-link"
                href="#Examples"
                onClick={() => go("Examples")}
                title="View example circuits"
              >
                Examples
              </a>
            </li>
          </ul>
        </div>

        <a
          className="navbar-brand"
          href="https://github.com/Aurux/PuzzlingLogic"
          target="_blank"
          rel="noreferrer"
        >
          <Logo
            src={GithubLogo}
            alt="GitHub"
            width="30"
            height="24"
            className="d-inline-block align-text-top"
            title="View source code!"
          />
          {/* Icon only on phones, so the navbar stays one row. */}
          <span className="d-none d-sm-inline">View on Github</span>
        </a>
      </div>
    </nav>
  );
};

export default NavBar;
