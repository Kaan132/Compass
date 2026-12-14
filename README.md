# Compass

One-page website for Compass, a college recruiting service. Families get an honest read on their athlete, then get matched with a vetted recruiting expert.

## Files

- `index.html`: the whole website (HTML, CSS and JS in one file). Open it in a browser to preview.
- `google-forms-setup.gs`: Google Apps Script that builds the two Google Forms and connects bookings to Google Calendar. Run `setup()` once at script.google.com (instructions are at the top of the file).

## Google Forms

- Book a call (families): https://docs.google.com/forms/d/13C5HFqu2EPmrAzR0E3DezrN8Y1HCNBBEN01UjlnqmsI/viewform
- Expert application: https://docs.google.com/forms/d/1UqRu37jd3_6-Re5agJjoM8XLd6ktqc1bsxQYEZ8HtsM/viewform

Every "Book a call" button on the site points to the booking form (set in the `FORM` constant at the bottom of `index.html`).

## Publishing

To put it online for free: in this repo's Settings > Pages, choose "Deploy from a branch", pick `main` and `/ (root)`, and save. The site will be at `https://<your-username>.github.io/compass/`.

## To do

- Add questions to the Google Forms by running `google-forms-setup.gs`, then click Publish on each form.
- Add a real contact email and a custom domain.
- Expert bench is soccer only so far; the site says all sports.
