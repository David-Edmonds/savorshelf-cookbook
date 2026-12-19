# Leggacy family book
Open docs/cookbook/family.html on localhost or HTTPS. No additional build step. Deploy with the existing Pages workflow after review. Run node --test tests/family.test.cjs.

Decision: keep this web feature in IndexedDB, separate from legacy saved recipes and native storage. Copying an existing dish prefills the editor without changing its source. No external accounts, uploads, printing services or synchronization. Share unencrypted JSON files only with intended recipients. A recipe export includes every version. Imports add independent copies. File limit 25 MB; 5 MB per attachment. Print uses newest versions. Invite links require access to the deployment.

Next: device tests for microphones, printing and Android compatibility, then review collaborative sync and fulfillment separately. The existing APK is unchanged.