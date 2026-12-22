import styled, { keyframes } from "styled-components";

import Chip from "/src/assets/chip.png";

const float = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
`;

const Wrapper = styled.section`
  min-height: 100vh;
  /* Clears the fixed navbar. */
  padding: 88px 24px 40px;
  background: #25a07f;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const Hero = styled.div`
  width: min(1100px, 100%);
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 40px;
  align-items: center;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
    text-align: center;
  }
`;

const Title = styled.h1`
  margin: 0 0 12px;
  font-size: clamp(2.4rem, 5vw, 3.6rem);
  font-weight: 800;
  color: white;
`;

const Lead = styled.p`
  max-width: 34em;
  margin: 0 0 28px;
  font-size: 1.2rem;
  color: rgba(255, 255, 255, 0.9);

  @media (max-width: 900px) {
    margin-left: auto;
    margin-right: auto;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;

  @media (max-width: 900px) {
    justify-content: center;
  }

  .btn-light {
    color: #1d7f65;
    font-weight: 600;
  }
`;

const Features = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
  color: rgba(255, 255, 255, 0.85);

  @media (max-width: 900px) {
    justify-content: center;
  }

  li::before {
    content: "●";
    margin-right: 8px;
    color: #b8f5df;
  }
`;

const Illustration = styled.img`
  width: 100%;
  max-width: 480px;
  justify-self: center;
  animation: ${float} 6s ease-in-out infinite;

  @media (max-width: 900px) {
    max-width: 300px;
    grid-row: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

interface Props {
  onChangeContent: (page: string) => void;
}

const Home = ({ onChangeContent }: Props) => {
  const go = (page: string) => {
    window.location.hash = page;
    onChangeContent(page);
  };

  return (
    <Wrapper>
      <Hero>
        <div>
          <Title>Puzzling Logic</Title>
          <Lead>
            Build circuits from logic gates, flip the switches and watch the
            signals flow. Learn the logic that powers every computer.
          </Lead>
          <Actions>
            <button
              type="button"
              className="btn btn-light btn-lg"
              onClick={() => go("Play")}
            >
              Start building
            </button>
            <button
              type="button"
              className="btn btn-outline-light btn-lg"
              onClick={() => go("Examples")}
            >
              Browse examples
            </button>
          </Actions>
          <Features>
            <li>Drag-and-drop gates</li>
            <li>Live signals</li>
            <li>Make your own components</li>
          </Features>
        </div>
        <Illustration src={Chip} alt="" />
      </Hero>
    </Wrapper>
  );
};

export default Home;
