// ============================================================
// DER DRITTE – HTML email template builder
// ============================================================
// Single base template; content injected per language/type.
// Mirrors the design from emails/de/confirm-signup.html.
// ============================================================

interface TemplateParams {
  lang: string;
  heading: string;
  preheader: string;
  /** Each entry becomes a <p> block. */
  bodyLines: string[];
  ctaUrl: string;
  ctaLabel: string;
  fallbackText: string;
  otpCode?: string;
  otpHint?: string;
  otpLabel?: string;
  footerIgnore: string;
  footerTagline: string;
  footerLegal: string;
  footerPrivacy: string;
  footerTerms: string;
}

export function buildEmailHtml(p: TemplateParams): string {
  const bodyParagraphs = p.bodyLines
    .map((line, i) => {
      // First paragraph is bold/dark, rest are lighter
      if (i === 0) {
        return `<p style="margin:0 0 16px;color:#2d2d2d;font-size:16px;line-height:26px">${line}</p>`;
      }
      const marginBottom = i === p.bodyLines.length - 1 ? '32px' : '24px';
      return `<p style="margin:0 0 ${marginBottom};color:#5a5a5a;font-size:15px;line-height:24px">${line}</p>`;
    })
    .join('\n                      ');

  const otpSection =
    p.otpCode && p.otpLabel
      ? `
                      <div style="margin:24px auto 0;max-width:320px;border:1px solid #e8e5e0;border-radius:14px;background-color:#f5f3f0;padding:20px 16px;text-align:center">
                        <p style="margin:0 0 10px;color:#6b6b6b;font-size:13px;line-height:18px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase">${p.otpLabel}</p>
                        <p style="margin:0;color:#2d2d2d;font-size:32px;line-height:36px;font-weight:700;letter-spacing:0.28em;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace">
                          ${p.otpCode}
                        </p>
                        ${p.otpHint ? `<p style="margin:12px 0 0;color:#8b8b8b;font-size:12px;line-height:18px">${p.otpHint}</p>` : ''}
                      </div>`
      : '';

  return `<!doctype html>
<html lang="${p.lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${p.heading}</title>
    <!--[if mso]>
      <noscript>
        <xml>
          <o:OfficeDocumentSettings>
            <o:PixelsPerInch>96</o:PixelsPerInch>
          </o:OfficeDocumentSettings>
        </xml>
      </noscript>
    <![endif]-->
    <style>
      *{margin:0;padding:0}
      body,table,td,p,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
      table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}
      img{-ms-interpolation-mode:bicubic;border:0;height:auto;line-height:100%;outline:none;text-decoration:none}
      body{width:100%!important;height:100%!important;margin:0!important;padding:0!important;background-color:#f5f3f0}
      a{color:#6b8f71;text-decoration:none}
      @media only screen and (max-width:600px){
        .email-container{width:100%!important;max-width:100%!important}
        .email-content{padding:32px 24px!important}
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#f5f3f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">
      ${p.preheader}
      &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
    </div>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#f5f3f0">
      <tr>
        <td align="center" style="padding:40px 16px">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="560" class="email-container" style="max-width:560px;width:100%">
            <!-- Logo -->
            <tr>
              <td align="center" style="padding-bottom:32px">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" width="56" height="56" style="background-color:#6b8f71;border-radius:28px;mso-border-alt:none">
                      <span style="display:inline-block;width:56px;line-height:56px;text-align:center;font-size:26px;font-weight:700;color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">3</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Main card -->
            <tr>
              <td style="background-color:#fafaf8;border-radius:16px;border:1px solid #e8e5e0;overflow:hidden">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                  <tr><td style="height:4px;background-color:#6b8f71;font-size:0;line-height:0">&nbsp;</td></tr>
                  <tr>
                    <td class="email-content" style="padding:48px 48px 40px">
                      <h1 style="margin:0 0 24px;font-size:24px;font-weight:600;color:#2d2d2d;line-height:32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
                        ${p.heading}
                      </h1>
                      ${bodyParagraphs}
                      <!-- CTA Button -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        <tr>
                          <td align="center">
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                              <tr>
                                <td style="border-radius:12px;background-color:#6b8f71">
                                  <a href="${p.ctaUrl}" target="_blank" style="display:inline-block;padding:16px 40px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;mso-padding-alt:0">
                                    <!--[if mso]><i style="mso-font-width:-100%;mso-text-raise:24pt">&nbsp;</i><![endif]-->
                                    <span style="mso-text-raise:12pt">${p.ctaLabel}</span>
                                    <!--[if mso]><i style="mso-font-width:-100%">&nbsp;</i><![endif]-->
                                  </a>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                      ${otpSection}
                      <p style="margin:24px 0 0;color:#b8b5b0;font-size:12px;line-height:20px;text-align:center;word-break:break-all">
                        ${p.fallbackText}<br />
                        <a href="${p.ctaUrl}" style="color:#8b8b8b">${p.ctaUrl}</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Footer note -->
            <tr>
              <td style="padding:24px 16px 0">
                <p style="margin:0 0 16px;color:#b8b5b0;font-size:13px;line-height:20px;text-align:center">
                  ${p.footerIgnore}
                </p>
              </td>
            </tr>
            <!-- Footer -->
            <tr>
              <td style="padding:16px 16px 0">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                  <tr>
                    <td align="center" style="padding-bottom:8px">
                      <span style="font-size:13px;color:#b8b5b0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
                        ${p.footerTagline}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td align="center">
                      <span style="font-size:12px;color:#d4d2ce;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
                        <a href="https://derdritte.app/legal/impressum" style="color:#d4d2ce;text-decoration:none">${p.footerLegal}</a>
                        &nbsp;&middot;&nbsp;
                        <a href="https://derdritte.app/legal/privacy" style="color:#d4d2ce;text-decoration:none">${p.footerPrivacy}</a>
                        &nbsp;&middot;&nbsp;
                        <a href="https://derdritte.app/legal/terms" style="color:#d4d2ce;text-decoration:none">${p.footerTerms}</a>
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
