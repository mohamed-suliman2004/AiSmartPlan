<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Testing
    |--------------------------------------------------------------------------
    |
    | The package default looks for pages in "resources/js/Pages", but this
    | project keeps them in "resources/js/pages". Windows ignores the case
    | difference; Linux (GitHub Actions) does not, so the path is set here.
    | Options not listed here fall back to the package defaults.
    |
    */

    'testing' => [

        'ensure_pages_exist' => true,

        'page_paths' => [
            resource_path('js/pages'),
        ],

        'page_extensions' => [
            'js',
            'jsx',
            'svelte',
            'ts',
            'tsx',
            'vue',
        ],

    ],

];
