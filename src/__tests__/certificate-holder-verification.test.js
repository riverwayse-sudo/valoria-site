const fs = require('fs')
const path = require('path')

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('certificate holder verification contract', () => {
  const pagePath = 'src/app/certificate/[token]/page.jsx'

  test('the Next.js 15 route awaits dynamic params before looking up the certificate', () => {
    const page = read(pagePath)
    expect(page).toContain('const { token } = await params')
    expect(page).toContain(".eq('verification_token',token)")
    expect(page).not.toContain(".eq('verification_token',params.token)")
  })

  test('the verified certificate resolves its holder from the certificate professional_id', () => {
    const page = read(pagePath)
    expect(page).toContain(".select('certificate_number,title,event_title,event_date,issuer,issued_at,professional_id')")
    expect(page).toContain(".from('professional_profiles')")
    expect(page).toContain(".select('display_name')")
    expect(page).toContain(".eq('id',certificate.professional_id)")
  })

  test('the verification page fails closed when the linked holder cannot be confirmed', () => {
    const page = read(pagePath)
    expect(page).toContain('if(holderError || !holder')
    expect(page).toContain('Certificate not verified.')
    expect(page).toContain('could not confirm the certificate holder')
  })

  test('the public verification record visibly identifies the certificate holder', () => {
    const page = read(pagePath)
    expect(page).toContain('CERTIFICATE HOLDER')
    expect(page).toContain('{holder.display_name}')
  })

  test('the holder is not taken from an arbitrary request-supplied identity', () => {
    const page = read(pagePath)
    expect(page).toContain('.eq(\'id\',certificate.professional_id)')
    expect(page).not.toContain('params.email')
    expect(page).not.toContain('params.name')
    expect(page).not.toContain('searchParams')
  })
})


// Staging-trigger marker only: run the isolated certificate-holder acceptance audit.
