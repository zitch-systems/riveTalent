export function HowItWorks() {
  return (
    <section className="sec">
      <div className="wrap">
        <div className="section-head">
          <span className="section-kicker">How it works</span>
          <h2>From search to application</h2>
        </div>
        <div className="steps-grid">
          <div className="step">
            <div className="num">01</div>
            <h3>Browse free, no card needed</h3>
            <p>Search roles by title, category and location. Read the listed country requirements before applying.</p>
          </div>
          <div className="step">
            <div className="num">02</div>
            <h3>Check your eligibility</h3>
            <p>Check the working hours, location and experience requirements. New accounts get three applications in the first seven days.</p>
            <div className="price-row">
              <span className="price-pill">Day Pass · ₦500</span>
              <span className="price-pill">Pro · ₦2,999/mo</span>
            </div>
          </div>
          <div className="step">
            <div className="num">03</div>
            <h3>Follow up</h3>
            <p>Complete the employer’s application form, then update your tracker as you hear back.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
