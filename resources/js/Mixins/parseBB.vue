<script>
export default {
    data: () => ({
        bbDef:[
            {f: 'b', 'r':'strong'},
            {f: 'h2', 'r':'h2'},
        ]
    }),
    methods: {
        neutralizeTags(sample){
            // Output is rendered with v-html in a text context: removing raw < and > makes it
            // impossible to inject an element. Entities already escaped server side (&amp; &#039;)
            // are left untouched so they are not double encoded.
            return String(sample === undefined || sample === null ? '' : sample)
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
        },
        parseBB(sample){
            // neutralize first so only the whitelisted BBCode tags below can produce markup
            sample = this.neutralizeTags(sample)
            for (const iterator of this.bbDef) {
                sample = sample.replaceAll('['+iterator.f+']', '<'+iterator.r+'>')
                sample = sample.replaceAll('[/'+iterator.f+']', '</'+iterator.r+'>')
            }
            return sample
        },
    }
};
</script>

